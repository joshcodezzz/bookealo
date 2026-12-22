export function formatUSD(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return "$0";
  }
  const value = Number(amount);
  const hasDecimals = Math.abs(value % 1) > 0.001;

  // «$1,250», como se escribe en Panamá (Intl en es-PA pone «USD 1,250»).
  const digits = Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: hasDecimals ? 2 : 0, maximumFractionDigits: 2 });
  return `${value < 0 ? "-" : ""}$${digits}`;
}
