export type StreakStatus = { is_lit: boolean; days: number; checked_today: boolean };

// Número de día desde 1970 para una fecha AAAA-MM-DD, sin depender de zonas horarias
export function dayNumber(date: string): number {
  return Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
}

// La racha son los días consecutivos que terminan en el último check-in. Está encendida si ese
// check-in es de hoy o de ayer (aún se puede encender hoy); si pasó más de un día, se apagó sola.
// Tras un apagado manual solo cuentan los check-ins posteriores a extinguished_on.
export function computeStreakStatus(checkinDates: string[], today: string, extinguishedOn: string | null): StreakStatus {
  const dates = checkinDates
    .filter((date) => extinguishedOn === null || date > extinguishedOn)
    .sort()
    .reverse();
  const checked_today = dates[0] === today;
  if (dates.length === 0 || dayNumber(today) - dayNumber(dates[0]) > 1) {
    return { is_lit: false, days: 0, checked_today };
  }
  let days = 1;
  while (days < dates.length && dayNumber(dates[days - 1]) - dayNumber(dates[days]) === 1) days++;
  return { is_lit: true, days, checked_today };
}
