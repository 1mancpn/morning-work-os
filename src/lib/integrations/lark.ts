export async function larkNotify(text: string) {
  const url = process.env.LARK_WEBHOOK_URL;
  if (!url) throw new Error("LARK_WEBHOOK_URL not set");

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ msg_type: "text", content: { text } }),
  });
  if (!res.ok) throw new Error(`Lark notify failed: ${res.status}`);
  return res.json();
}
