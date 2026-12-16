// Vector transcription of the supplied two-colour LTI lockup.
// The capital paths also drive the journey loader.
export const initials = [
  "M0 0H7V23H15V29H0Z",
  "M0 0H18V5H12V29H6V5H0Z",
  "M0 0H6V29H0Z",
];
const alphabet: Record<string, string> = {
  L: initials[0],
  T: initials[1],
  I: initials[2],
  e: "M16 20H6Q6 26 15 23V28Q0 33 0 18Q0 7 8 7Q17 7 16 20ZM6 16H11Q11 11 8.5 11Q6 11 6 16Z",
  i: "M0 1H6V6H0ZM0 8H6V29H0Z",
  s: "M13 8V13Q6 10 6 13Q6 14 10 16Q15 18 14 23Q13 31 1 28V23Q8 26 8 23Q8 22 4 20Q-1 18 0 13Q1 5 13 8Z",
  u: "M0 8H6V22Q6 26 10 23V8H16V29H11V27Q0 34 0 23Z",
  r: "M0 8H5V11Q7 7 11 7V14Q8 13 6 16V29H0Z",
  a: "M1 9Q16 3 16 16V29H11V27Q1 33 0 24Q-1 16 10 16Q11 10 1 14ZM10 20Q5 20 6 24Q7 26 10 24Z",
  v: "M0 8H6L9 22L12 8H18L12 29H6Z",
  l: "M0 0H6V29H0Z",
  n: "M0 8H5V10Q16 2 16 14V29H10V15Q10 11 6 14V29H0Z",
  t: "M3 4L9 2V8H13V13H9V22Q9 25 13 24V29Q3 31 3 23V13H0V8H3Z",
  o: "M0 18Q0 7 8.5 7Q17 7 17 18Q17 29 8.5 29Q0 29 0 18ZM6 18Q6 25 8.5 25Q11 25 11 18Q11 11 8.5 11Q6 11 6 18Z",
};
const widths: Record<string, number> = {
  L: 15,
  T: 18,
  I: 6,
  e: 16,
  i: 6,
  s: 14,
  u: 16,
  r: 11,
  a: 16,
  v: 18,
  l: 6,
  n: 16,
  t: 13,
  o: 17,
};
function word(str: string, x: number, y: number, width: number) {
  const letters = [...str],
    scale = width / (letters.reduce((n, l) => n + widths[l] + 1, 0) - 1);
  return letters
    .map((l) => {
      let i = 0;
      const path = alphabet[l].replace(/[MHVLQZ]|-?\d+(?:\.\d+)?/g, (m) => {
        if (/[MHVLQZ]/.test(m)) {
          i = m === "V" ? 1 : 0;
          return m;
        }
        return String(
          Math.round(100 * (i++ % 2 ? y + Number(m) : x + Number(m) * scale)) /
            100,
        );
      });
      x += (widths[l] + 1) * scale;
      return path;
    })
    .join("");
}
export const brandPaths = [
  "M56 40C20 16 29 48 68 85C90 107 112 123 114 108L116 110C116 130 79 105 56 78C22 39 24 18 56 39Z" +
    word("International", 96, 58, 173),
  "M41 63C3 57 28 77 61 89C89 99 118 105 109 90L112 92C126 113 50 95 24 73C13 63 23 56 41 62Z" +
    word("Leisure", 63, 33, 100) +
    word("Travel", 168, 33, 83),
];
