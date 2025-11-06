import { utils, writeFileXLSX } from "xlsx";

export default function (products = [], integration) {
  let yourDate = new Date();
  const offset = yourDate.getTimezoneOffset();
  yourDate = new Date(yourDate.getTime() - offset * 60 * 1000);
  const date = yourDate.toISOString().split("T")[0];
  
  /* generate worksheet from state */
  const ws = utils.json_to_sheet(products);
  /* create workbook and append worksheet */
  const wb = utils.book_new();
  utils.book_append_sheet(wb, ws, "Products");
  /* export to XLSX */
  writeFileXLSX(wb, `${integration}-${date}.xlsx`);
}
