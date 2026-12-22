import Papa from "papaparse";

export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const blob = new Blob([Papa.unparse(rows, { escapeFormulae: true })], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadPdf(filename: string, title: string, head: string[], body: string[][]) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text(title, 14, 18);
  doc.setFontSize(10);
  doc.text(new Date().toLocaleString("en-IN"), 14, 25);
  autoTable(doc, { head: [head], body, startY: 30, headStyles: { fillColor: [0, 0, 0] } });
  doc.save(filename);
}
