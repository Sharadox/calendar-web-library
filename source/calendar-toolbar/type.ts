import type { CalendarView } from "@sharadox/calendar-web-library/calendar-period/type";
import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";

export interface CalendarToolbarProperties {
  locale: CalendarLocale;
  /** The view shown, and a day of its period (an ISO date). */
  view: CalendarView;
  date: string;
  /** Today (an ISO date), where Today goes. */
  today: string;
  /** The first day of the week: 0 Sunday, 1 Monday (the default)… */
  weekStart?: number;
  onViewChange: (view: CalendarView) => void;
  /** Today, Previous or Next pressed: the new day of the period. */
  onDateChange: (date: string) => void;
  /** Create Event, shown when given (the keyboard's way to create, beside dragging on the hours). */
  onCreate?: () => void;
  /** The views offered, in order (all four unless told). */
  views?: readonly CalendarView[];
  className?: string;
}
