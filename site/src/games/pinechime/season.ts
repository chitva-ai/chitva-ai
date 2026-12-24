/** From 20 December to 1 January, by the visitor's own calendar, the pine wears a star and small lights. */
export const festive = (day: Date): boolean => (day.getMonth() === 11 ? day.getDate() >= 20 : day.getMonth() === 0 && day.getDate() === 1);
