"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useEffect, useState } from "react";
import { FadeIn } from "@/components/fade";
import { downloadCsv } from "@/lib/download";

export default function FoodTab({ token }: { token: string }) {
  const cfg = useQuery(api.food.configFoodGet, { token });
  const menu = useQuery(api.food.menuAdmin, { token });
  const orders = useQuery(api.food.ordersAdmin, { token });
  const setConfig = useMutation(api.food.setFoodConfig);
  const setItem = useMutation(api.food.setMenuItem);
  const resetOrderMut = useMutation(api.food.resetOrder);
  const generateQrUploadUrl = useMutation(api.food.generatePaymentQrUploadUrl);
  const setPaymentQr = useMutation(api.food.setPaymentQr);

  const [rnameInput, setRnameInput] = useState("");
  const [vpaInput, setVpaInput] = useState("");
  const [linkInput, setLinkInput] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [evidenceDriveInput, setEvidenceDriveInput] = useState("");
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [qrBusy, setQrBusy] = useState(false);
  const [foodEnabledInput, setFoodEnabledInput] = useState(cfg?.foodEnabled ?? false);
  const [itemDraft, setItemDraft] = useState<Record<number, { name: string; price: string; veg: boolean; cat: string }>>({});
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!cfg) return;
    setRnameInput((value) => value || cfg.restaurantName);
    setVpaInput((value) => value || cfg.upiVpa);
    setLinkInput((value) => value || cfg.payLink);
    setNoteInput((value) => value || cfg.foodNote);
    setEvidenceDriveInput((value) => value || cfg.paymentEvidenceDriveUrl);
    setFoodEnabledInput(cfg.foodEnabled);
  }, [cfg]);

  if (!cfg || !menu || !orders) {
    return <p className="text-base text-mut blink">Loading food desk...</p>;
  }

  // master kitchen tally: summed quantities per item across every order
  const kitchenTally = (() => {
    const tally = new Map<string, number>();
    for (const o of orders.orders) {
      for (const i of o.items as { qty: number; name: string }[]) {
        tally.set(i.name, (tally.get(i.name) ?? 0) + i.qty);
      }
    }
    return Array.from(tally.entries()).sort((a, b) => b[1] - a[1]);
  })();

  const rows = Array.from({ length: 40 }, (_, i) => i + 1);

  return (
    <div className="space-y-6">
      {msg && <p className={` text-base ${msg.includes("saved") ? "text-sage" : "text-flux"}`}>{msg}</p>}

      {/* restaurant config */}
      <FadeIn>
        <section className="border border-linesoft p-7">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-2xl font-semibold">Kitchen</h2>
            <span className="text-base text-mut">
              {cfg.restaurantName}
            </span>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            <input
              value={rnameInput}
              onChange={(e) => setRnameInput(e.target.value)}
              placeholder="Kitchen name"
              className="field text-base px-4 py-2.5"
            />
            <input
              value={vpaInput}
              onChange={(e) => setVpaInput(e.target.value)}
              placeholder="UPI ID (e.g. store@okhdfc)"
              className="field text-base px-4 py-2.5"
              spellCheck={false}
            />
            <input
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              placeholder="Or payment link (https://...)"
              className="field text-base px-4 py-2.5"
              spellCheck={false}
            />
            <input
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Note for teams (e.g. pay on delivery available)"
              className="field text-base px-4 py-2.5"
            />
          </div>
          <label className="mt-4 flex items-center gap-3 text-base text-mut">
            <input
              type="checkbox"
              checked={foodEnabledInput}
              onChange={(event) => setFoodEnabledInput(event.target.checked)}
              className="accent-[#f5f4f0]"
            />
            Unlock food ordering for teams
          </label>
          <button
            onClick={async () => {
              setMsg("");
              const res = await setConfig({
                token,
                restaurantName: rnameInput,
                upiVpa: vpaInput,
                payLink: linkInput,
                foodNote: noteInput,
                foodEnabled: foodEnabledInput,
                paymentEvidenceDriveUrl: evidenceDriveInput,
              });
              if (res.ok) setMsg("Kitchen config saved.");
              else setMsg(res.error);
            }}
            className="mt-4 border border-line text-base px-6 py-2.5 hover:bg-ink hover:text-bg transition-colors"
          >
            Save kitchen
          </button>
          <div className="mt-6 border-t border-linesoft pt-5">
            <p className="text-base text-mut">Payment QR image</p>
            <p className="mt-2 text-base leading-relaxed text-mut">
              Upload the QR image here. It will appear on the team payment screen after ordering is unlocked.
            </p>
            {cfg.paymentQrUrl && <img src={cfg.paymentQrUrl} alt="Current payment QR" className="mt-4 h-32 w-32 bg-white p-1" />}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => setQrFile(event.target.files?.[0] ?? null)}
                className="text-base text-mut file:mr-3 file:border file:border-line file:bg-transparent file:px-3 file:py-2 file: file:text-base file:text-ink"
              />
              <button
                disabled={!qrFile || qrBusy}
                onClick={async () => {
                  if (!qrFile) return;
                  setQrBusy(true);
                  setMsg("");
                  try {
                    const upload = await generateQrUploadUrl({ token });
                    const response = await fetch(upload.uploadUrl, {
                      method: "POST",
                      headers: { "Content-Type": qrFile.type || "image/png" },
                      body: qrFile,
                    });
                    if (!response.ok) { setMsg("QR upload failed."); return; }
                    const { storageId } = await response.json() as { storageId: string };
                    await setPaymentQr({ token, paymentQrId: storageId as never });
                    setMsg("Payment QR saved.");
                    setQrFile(null);
                  } catch { setMsg("QR upload failed. Try again."); }
                  finally { setQrBusy(false); }
                }}
                className="border border-line px-4 py-2.5 text-base text-mut hover:bg-ink hover:text-bg disabled:opacity-30"
              >
                {qrBusy ? "Uploading..." : "Upload QR"}
              </button>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <input
                value={evidenceDriveInput}
                onChange={(event) => setEvidenceDriveInput(event.target.value)}
                placeholder="Drive folder for screenshots / QR backup"
                className="field min-w-[280px] flex-1 px-3 py-2.5 text-base"
              />
              {evidenceDriveInput && <a href={evidenceDriveInput} target="_blank" rel="noreferrer" className="border border-line px-3 py-2.5 text-base text-mut hover:text-ink">Open drive</a>}
            </div>
          </div>
        </section>
      </FadeIn>

      {/* menu editor */}
      <FadeIn>
        <section className="border border-linesoft p-7">
          <h2 className="text-2xl font-semibold mb-5">Menu</h2>
          <div className="space-y-2 overflow-x-auto">
            {rows.map((order) => {
              const existing = menu.items.find((m) => m.order === order);
              const d = itemDraft[order] ?? {
                name: existing?.name ?? "",
                price: existing ? String(existing.price) : "",
                veg: existing?.veg ?? true,
                cat: existing?.cat ?? "",
              };
              return (
                <div key={order} className="grid min-w-[640px] grid-cols-[28px_1fr_90px_140px_110px_auto] gap-2 items-center">
                  <span className="text-base text-mut">{String(order).padStart(2, "0")}</span>
                  <input
                    value={d.name}
                    onChange={(e) => setItemDraft((p) => ({ ...p, [order]: { ...d, name: e.target.value } }))}
                    placeholder="Item name"
                    className="field text-base px-3 py-2"
                  />
                  <input
                    value={d.price}
                    onChange={(e) => setItemDraft((p) => ({ ...p, [order]: { ...d, price: e.target.value.replace(/[^0-9]/g, "") } }))}
                    placeholder="Price"
                    className="field text-base px-3 py-2"
                    spellCheck={false}
                  />
                  <input
                    value={d.cat}
                    onChange={(e) => setItemDraft((p) => ({ ...p, [order]: { ...d, cat: e.target.value } }))}
                    placeholder="Section"
                    className="field text-base px-3 py-2"
                  />
                  <button
                    onClick={() => setItemDraft((p) => ({ ...p, [order]: { ...d, veg: !d.veg } }))}
                    className={`border px-3 py-2 text-base transition-colors ${
                      d.veg ? "border-sage/50 text-sage" : "border-flux/50 text-flux"
                    }`}
                  >
                    {d.veg ? "Veg" : "Non-veg"}
                  </button>
                  <button
                    onClick={async () => {
                      setMsg("");
                      const res = await setItem({ token, order, name: d.name, price: parseInt(d.price || "0", 10), veg: d.veg, cat: d.cat || "MENU" });
                      if (res.ok) { setItemDraft((p) => { const n = { ...p }; delete n[order]; return n; }); setMsg("Menu saved."); }
                      else setMsg(res.error);
                    }}
                    className="border border-line text-base px-4 py-2 hover:bg-ink hover:text-bg transition-colors"
                  >
                    Save
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </FadeIn>

      {/* order summary = kitchen handoff sheet */}
      <FadeIn>
        <section className="border border-linesoft p-7">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <h2 className="text-2xl font-semibold">Order Summary</h2>
            <div className="flex items-center gap-4 text-base text-mut">
              <span>{orders.orders.length} orders</span>
              <span className="text-amber">Revenue: ₹{orders.revenue}</span>
              <button
                onClick={() => {
                  const rowsOut: (string | number)[][] = [["Team ID", "Team Name", "Room", "Items", "Subtotal (Rs)", "Delivery (Rs)", "Total (Rs)", "Status", "Transaction ID", "Screenshot URL", "Placed At"]];
                  for (const o of orders.orders) {
                    rowsOut.push([
                      o.teamCode,
                      o.teamName,
                      o.roomNumber ?? "",
                      o.items.map((i: { qty: number; name: string }) => `${i.qty}x ${i.name}`).join(" | "),
                      o.subtotal,
                      o.deliveryCharge,
                      o.total,
                      o.status,
                      o.transactionId,
                      o.paymentScreenshotUrl ?? "",
                      new Date(o.placedAt).toISOString(),
                    ]);
                  }
                  rowsOut.push(["", "", "", "", "", "Grand total", orders.revenue]);
                  rowsOut.push([]);
                  rowsOut.push(["Kitchen tally"]);
                  rowsOut.push(["Item", "Total Qty"]);
                  for (const [name, qty] of kitchenTally) rowsOut.push([`${qty}x`, name]);

                  downloadCsv("orbitx-food-orders.csv", rowsOut);
                }}
                className="border border-line text-mut hover:text-ink px-4 py-2.5 transition-colors"
              >
                Export orders CSV
              </button>
            </div>
          </div>
          {kitchenTally.length > 0 && (
            <div className="border border-amber/40 bg-amber/5 px-5 py-4 mb-5">
              <p className="text-base text-amber mb-2">
                Kitchen tally - totals across all {orders.orders.length} orders
              </p>
              <div className="flex flex-wrap gap-3 text-base">
                {kitchenTally.map(([name, qty]) => (
                  <span key={name} className="text-ink">
                    <span className="text-amber font-bold">{qty}x</span> {name}
                  </span>
                ))}
              </div>
            </div>
          )}
          {orders.orders.length === 0 ? (
            <p className="text-base text-mut">No orders yet.</p>
          ) : (
            <div className="overflow-x-auto border border-linesoft max-h-[480px] overflow-y-auto">
              <table className="w-full text-base">
                <thead className="sticky top-0 bg-panel text-left text-mut">
                  <tr>
                    <th className="px-4 py-2.5 font-normal">Team</th>
                    <th className="px-4 py-2.5 font-normal">Room</th>
                    <th className="px-4 py-2.5 font-normal">Order</th>
                    <th className="px-4 py-2.5 font-normal">Subtotal</th>
                    <th className="px-4 py-2.5 font-normal">Delivery</th>
                    <th className="px-4 py-2.5 font-normal">Total</th>
                    <th className="px-4 py-2.5 font-normal">Status</th>
                    <th className="px-4 py-2.5 font-normal">Transaction</th>
                    <th className="px-4 py-2.5 font-normal">Proof</th>
                    <th className="px-4 py-2.5 font-normal">Placed at</th>
                    <th className="px-4 py-2.5 font-normal text-right">Reopen</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.orders.map((o) => (
                    <tr key={o._id} className="border-t border-linesoft align-top">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="text-flux mr-2">{o.teamCode}</span>
                        {o.teamName || <span className="text-mut">Unassigned</span>}
                      </td>
                      <td className="px-4 py-3 font-bold text-ink">{o.roomNumber || <span className="text-mut font-normal">-</span>}</td>
                      <td className="px-4 py-3 text-mut max-w-md">
                        {o.items.map((i: { qty: number; name: string; price: number }) => `${i.qty}x ${i.name} (₹${i.price})`).join(", ")}
                      </td>
                      <td className="px-4 py-3">₹{o.subtotal}</td>
                      <td className="px-4 py-3">₹{o.deliveryCharge}</td>
                      <td className="px-4 py-3">₹{o.total}</td>
                      <td className={`px-4 py-3 ${o.status === "confirmed" ? "text-sage" : "text-amber"}`}>{o.status === "confirmed" ? "Paid" : "Awaiting payment"}</td>
                      <td className="px-4 py-3 text-mut">{o.transactionId || "-"}</td>
                      <td className="px-4 py-3">{o.paymentScreenshotUrl ? <a href={o.paymentScreenshotUrl} target="_blank" rel="noreferrer" className="text-amber hover:text-ink">Open</a> : "-"}</td>
                      <td className="px-4 py-3 text-mut whitespace-nowrap">{new Date(o.placedAt).toLocaleString("en-IN")}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={async () => {
                            if (!confirm(`Reopen order window for ${o.teamCode}?`)) return;
                            const r = await resetOrderMut({ token, teamCode: o.teamCode });
                            if (r.ok) setMsg(`Order window reopened for ${o.teamCode}.`);
                            else setMsg(r.error);
                          }}
                          className="text-flux/70 hover:text-flux text-base"
                        >
                          Reopen
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="sticky bottom-0 bg-panel">
                  <tr className="text-ink">
                    <td className="px-4 py-3 text-base" colSpan={5}>Grand total</td>
                    <td className="px-4 py-3 text-base">₹{orders.revenue}</td>
                    <td colSpan={5} />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      </FadeIn>
    </div>
  );
}
