export const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

export const PRESETS = [6, 4, 3].map(step => ({
    label: `Каждые ${step} ч`,
    hours: HOURS.filter(hour => hour % step === 0),
}));

export const MAX_SAFE_GAP = 7;
