package com.chronodefense.samsungiap;

/*
 * Samsung In-App Purchase (IAP SDK 6.1+) için Capacitor köprüsü.
 *
 * JS tarafı: www/js/iap.js → createSamsungProvider()
 *   SamsungIap.init({ mode: 'test' | 'production' | 'always_fail' })
 *   SamsungIap.purchase({ itemId })        → { itemId, purchaseId, orderId, consumable }
 *   SamsungIap.consume({ purchaseIds })    → { results: [{ purchaseId, statusCode }] }
 *   SamsungIap.getOwned()                  → { items: [{ itemId, purchaseId, consumable }] }
 *
 * Kurulum (tools/setup-android.ps1 otomatik yapar):
 *   1) Samsung IAP SDK .aar dosyasını android/app/libs/ içine koy
 *      (developer.samsung.com → Galaxy IAP → SDK indir).
 *   2) Bu dosyayı android/app/src/main/java/com/chronodefense/samsungiap/ altına kopyala.
 *   3) MainActivity içinde registerPlugin(SamsungIapPlugin.class) çağır.
 *   4) AndroidManifest: <uses-permission android:name="com.samsung.android.iap.permission.BILLING"/>
 */

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import com.samsung.android.sdk.iap.lib.constants.HelperDefine;
import com.samsung.android.sdk.iap.lib.helper.IapHelper;
import com.samsung.android.sdk.iap.lib.vo.ConsumeVo;
import com.samsung.android.sdk.iap.lib.vo.ErrorVo;
import com.samsung.android.sdk.iap.lib.vo.OwnedProductVo;
import com.samsung.android.sdk.iap.lib.vo.PurchaseVo;

import java.util.ArrayList;

@CapacitorPlugin(name = "SamsungIap")
public class SamsungIapPlugin extends Plugin {

    private IapHelper iap;

    private IapHelper helper() {
        if (iap == null) iap = IapHelper.getInstance(getContext());
        return iap;
    }

    private static boolean ok(ErrorVo e) {
        return e != null && e.getErrorCode() == HelperDefine.IAP_ERROR_NONE;
    }

    private static String msg(ErrorVo e, String fallback) {
        if (e == null) return fallback;
        String s = e.getErrorString();
        return (s == null || s.isEmpty()) ? fallback + " (" + e.getErrorCode() + ")" : s;
    }

    @PluginMethod
    public void init(PluginCall call) {
        String mode = call.getString("mode", "test");
        HelperDefine.OperationMode m;
        if ("production".equals(mode)) m = HelperDefine.OperationMode.OPERATION_MODE_PRODUCTION;
        else if ("always_fail".equals(mode)) m = HelperDefine.OperationMode.OPERATION_MODE_TEST_FAILURE;
        else m = HelperDefine.OperationMode.OPERATION_MODE_TEST;
        helper().setOperationMode(m);
        JSObject r = new JSObject();
        r.put("mode", mode);
        call.resolve(r);
    }

    @PluginMethod
    public void purchase(PluginCall call) {
        final String itemId = call.getString("itemId");
        if (itemId == null || itemId.isEmpty()) { call.reject("itemId gerekli"); return; }
        call.setKeepAlive(true);
        getActivity().runOnUiThread(() -> {
            boolean started = helper().startPayment(itemId, "chrono", (ErrorVo err, PurchaseVo p) -> {
                if (ok(err) && p != null) {
                    JSObject r = new JSObject();
                    r.put("itemId", p.getItemId());
                    r.put("purchaseId", p.getPurchaseId());
                    r.put("orderId", p.getOrderId());
                    r.put("consumable", p.getIsConsumable());
                    call.resolve(r);
                } else {
                    call.reject(msg(err, "Ödeme tamamlanamadı"), err != null ? String.valueOf(err.getErrorCode()) : "-1");
                }
                call.setKeepAlive(false);
                bridge.releaseCall(call);
            });
            if (!started) {
                call.reject("Ödeme başlatılamadı (Galaxy Store yüklü ve güncel mi?)");
                call.setKeepAlive(false);
                bridge.releaseCall(call);
            }
        });
    }

    @PluginMethod
    public void consume(PluginCall call) {
        final String ids = call.getString("purchaseIds");
        if (ids == null || ids.isEmpty()) { call.reject("purchaseIds gerekli"); return; }
        call.setKeepAlive(true);
        getActivity().runOnUiThread(() -> helper().consumePurchasedItems(ids, (ErrorVo err, ArrayList<ConsumeVo> list) -> {
            if (ok(err)) {
                JSArray arr = new JSArray();
                if (list != null) for (ConsumeVo c : list) {
                    JSObject o = new JSObject();
                    o.put("purchaseId", c.getPurchaseId());
                    o.put("statusCode", c.getStatusCode());
                    arr.put(o);
                }
                JSObject r = new JSObject();
                r.put("results", arr);
                call.resolve(r);
            } else {
                call.reject(msg(err, "Tüketme başarısız"));
            }
            call.setKeepAlive(false);
            bridge.releaseCall(call);
        }));
    }

    @PluginMethod
    public void getOwned(PluginCall call) {
        call.setKeepAlive(true);
        getActivity().runOnUiThread(() -> helper().getOwnedList(HelperDefine.PRODUCT_TYPE_ALL, (ErrorVo err, ArrayList<OwnedProductVo> list) -> {
            if (ok(err)) {
                JSArray arr = new JSArray();
                if (list != null) for (OwnedProductVo o : list) {
                    JSObject j = new JSObject();
                    j.put("itemId", o.getItemId());
                    j.put("purchaseId", o.getPurchaseId());
                    j.put("consumable", o.getIsConsumable());
                    arr.put(j);
                }
                JSObject r = new JSObject();
                r.put("items", arr);
                call.resolve(r);
            } else {
                call.reject(msg(err, "Sahip olunan ürünler alınamadı"));
            }
            call.setKeepAlive(false);
            bridge.releaseCall(call);
        }));
    }
}
