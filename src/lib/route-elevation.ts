/** Minetti et al. (2002), running energy cost in J/kg/m; grade is rise/run.
 * https://doi.org/10.1152/japplphysiol.01177.2001
 * Flat-equivalent pace is pace * C(0) / C(grade). Not Strava's algorithm.
 */
export function flatEquivalentPace(pace: number, grade: number): number {
  if (!Number.isFinite(pace) || pace <= 0 || !Number.isFinite(grade) || Math.abs(grade) > 0.45) return NaN;
  const cost = 155.4 * grade ** 5 - 30.4 * grade ** 4 - 43.3 * grade ** 3
    + 46.3 * grade ** 2 + 19.5 * grade + 3.6;
  return pace * 3.6 / cost;
}

export function elevationAnalysis(points: number[][], distances: number[], paces: number[]) {
  // Average elevation over ±25 m, then estimate grade over ±50 m.
  // Do not infer grade across separate GPX track segments.
  const elevations = points.map((_, index) => {
    let sum = 0, count = 0;
    for (let i = index; i >= 0 && distances[index] - distances[i] <= 0.025; i--) {
      if (Number.isFinite(points[i][2])) { sum += points[i][2]; count++; }
    }
    for (let i = index + 1; i < points.length && distances[i] - distances[index] <= 0.025; i++) {
      if (Number.isFinite(points[i][2])) { sum += points[i][2]; count++; }
    }
    return Number.isFinite(points[index][2]) && count ? sum / count : NaN;
  });
  const gaps = elevations.map((_, index) => {
    let left = index, right = index;
    while (left > 0 && distances[index] - distances[left] < 0.05 && distances[left] > distances[left - 1]) left--;
    while (right < points.length - 1 && distances[right] - distances[index] < 0.05 && distances[right + 1] > distances[right]) right++;
    const metres = (distances[right] - distances[left]) * 1000;
    if (metres < 30) return NaN;
    return flatEquivalentPace(paces[index], (elevations[right] - elevations[left]) / metres);
  });
  return { elevations, gaps };
}
