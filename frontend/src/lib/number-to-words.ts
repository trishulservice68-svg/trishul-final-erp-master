// Convert a number to words using the Indian numbering system (Lakh / Crore).
// e.g. 156645 -> "INR One Lakh Fifty Six Thousand Six Hundred Forty Five Only"

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
]

const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
]

/** Words for a number 0–99. */
function twoDigits(n: number): string {
  if (n < 20) return ONES[n]
  const tens = Math.floor(n / 10)
  const ones = n % 10
  return TENS[tens] + (ones ? " " + ONES[ones] : "")
}

/** Words for a number 0–999. */
function threeDigits(n: number): string {
  const hundred = Math.floor(n / 100)
  const rest = n % 100
  const parts: string[] = []
  if (hundred) parts.push(ONES[hundred] + " Hundred")
  if (rest) parts.push(twoDigits(rest))
  return parts.join(" ")
}

/**
 * Convert a positive integer to Indian-system words (no currency prefix).
 * Returns "Zero" for 0.
 */
export function numberToIndianWords(value: number): string {
  let n = Math.floor(Math.abs(value))
  if (n === 0) return "Zero"

  const parts: string[] = []

  const crore = Math.floor(n / 10000000)
  n %= 10000000
  const lakh = Math.floor(n / 100000)
  n %= 100000
  const thousand = Math.floor(n / 1000)
  n %= 1000
  const rest = n // 0–999

  if (crore) parts.push(numberToIndianWords(crore) + " Crore")
  if (lakh) parts.push(twoDigits(lakh) + " Lakh")
  if (thousand) parts.push(twoDigits(thousand) + " Thousand")
  if (rest) parts.push(threeDigits(rest))

  return parts.join(" ").trim()
}

/**
 * Full amount in words for an invoice, matching the Bhoomi Hills layout:
 * "INR One Lakh Fifty Six Thousand Six Hundred Forty Five Only".
 * Paise, if any, are appended as "and NN Paise".
 */
export function amountInWords(amount: number | string | null | undefined): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount ?? 0
  if (!num || isNaN(num)) return "INR Zero Only"

  const negative = num < 0
  const abs = Math.abs(num)
  const rupees = Math.floor(abs)
  const paise = Math.round((abs - rupees) * 100)

  let words = numberToIndianWords(rupees)
  if (paise > 0) {
    words += ` and ${twoDigits(paise)} Paise`
  }

  return `INR ${negative ? "Minus " : ""}${words} Only`
}
