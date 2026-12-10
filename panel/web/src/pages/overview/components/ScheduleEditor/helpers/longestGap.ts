export function longestGap(hours: number[]): number {
    if (!hours.length) return 0;
    return Math.max(...hours.map((hour, i) => (hours[(i + 1) % hours.length] - hour + 24) % 24 || 24));
}
