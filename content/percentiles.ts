// Percentile ranks in effect May 1, 2026 to April 30, 2027. Source: https://www.aamc.org/media/89826/download
export const PERCENTILE_SOURCE = "AAMC percentile ranks, May 2026 to April 2027";
const T = [0,0,0,1,1,2,2,3,4,5,6,8,9,11,12,14,16,18,20,23,25,28,31,33,36,39,42,45,48,52,55,58,61,64,67,71,74,76,79,82,84,86,89,91,92,94,95,96,97,98,99,99,99,100,100,100,100];
const S: Record<string, number[]> = {
  CP: [2,4,9,16,25,35,46,56,67,77,85,91,96,99,100], CARS: [1,3,8,15,25,37,50,62,74,84,90,95,98,99,100],
  BB: [1,4,8,15,23,32,43,53,64,75,84,90,96,98,100], PS: [1,3,6,10,17,25,34,44,54,65,76,85,92,97,100],
};
export const totalPercentile = (n: number) => T[n - 472] ?? null;
export const sectionPercentile = (s: string, n: number) => S[s]?.[n - 118] ?? null;
