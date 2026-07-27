import {differenceInCalendarDays, format, isValid, parseISO} from "date-fns";

export const VUE_APP_CODE_ENFORCEMENT_API_URL = import.meta.env.VUE_APP_CODE_ENFORCEMENT_API_URL ?? ''
export const VUE_APP_CODE_ENFORCEMENT_API_URL_PARAMS = import.meta.env.VUE_APP_CODE_ENFORCEMENT_API_URL_PARAMS ?? ''
export const VUE_APP_CODE_ENFORCEMENT_API_CLIENT_ID = import.meta.env.VUE_APP_CODE_ENFORCEMENT_API_CLIENT_ID ?? ''
export const VUE_APP_CODE_ENFORCEMENT_APP_URL = import.meta.env.VUE_APP_CODE_ENFORCEMENT_APP_URL ?? ''
export const VUE_APP_MICROSOFT_CLIENT_ID = import.meta.env.VUE_APP_MICROSOFT_CLIENT_ID ?? ''
export const VUE_APP_MICROSOFT_AUTHORITY = import.meta.env.VUE_APP_MICROSOFT_AUTHORITY ?? ''
export const VUE_APP_LOGIN_REDIRECT_PATH = import.meta.env.VUE_APP_LOGIN_REDIRECT_PATH ?? ''
export const VUE_APP_POST_LOGOUT_PATH = import.meta.env.VUE_APP_POST_LOGOUT_PATH ?? ''

// @ts-expect-error this is a static value replaced by the vite build system
export const APP_VERSION = __APP_VERSION__

// @ts-expect-error this is a static value replaced by the vite build system
export const API_VERSION = __API_VERSION__

/* ---------------------------------------------------------------------------
 * Roles
 *
 * The CodeEnforcement.* strings mirror \app\constants in the code-enforcement
 * API; User.* are granted by the framework user-crud service. Note that the
 * router guard AND-s a route's requiredRoles (AuthUser.hasAllRoles), so a
 * <route> block should list the single role that page needs, not a set of
 * alternatives.
 *
 * Officer/clerk capability is additionally scoped per municipality on the
 * server (municipality.officerUserIds / clerkUserIds); the role alone is not
 * sufficient, so a control gated on ROLE_OFFICER can still be refused by the
 * API's policy service for a town the user is not assigned to.
 * ------------------------------------------------------------------------- */

export const ROLE_USER_READ = 'User.Read';
export const ROLE_USER_WRITE = 'User.Write';

export const ROLE_OFFICER = 'CodeEnforcement.Officer';
export const ROLE_CLERK = 'CodeEnforcement.Clerk';
export const ROLE_ADMIN = 'CodeEnforcement.Admin';
export const ROLE_VIEWER = 'CodeEnforcement.Viewer';

export const ADMIN_ROLES = [
  ROLE_ADMIN,
  ROLE_USER_READ,
  ROLE_USER_WRITE,
];


export const ALL_ROLES = [
  ROLE_OFFICER,
  ROLE_CLERK,
  ROLE_ADMIN,
  ROLE_VIEWER,
  ROLE_USER_READ,
  ROLE_USER_WRITE
]

/* ---------------------------------------------------------------------------
 * Domain vocabularies (mirror \app\constants in the API)
 *
 * Each entry carries the wire `value` plus the `title` shown in selects and
 * chips. Use `labelFor()` to render a stored value.
 * ------------------------------------------------------------------------- */

export interface IChoice {
  value: string
  title: string
}

/**
 * Workflow events, for labelling the case action menu. Which of these are
 * actually available on a given case comes from `GET /case/{id}/events` — the
 * API filters this list through the FSM's own guards, so the app never
 * duplicates the transition table.
 */
export const CASE_EVENTS: IChoice[] = [
  {value: 'triage', title: 'Triage'},
  {value: 'inspect', title: 'Record Inspection'},
  {value: 'issueNotice', title: 'Issue Notice'},
  {value: 'issueWarning', title: 'Issue Warning'},
  {value: 'issueViolation', title: 'Issue Violation'},
  {value: 'close', title: 'Close Case'},
  {value: 'reopen', title: 'Reopen Case'},
]

export const CASE_STATUSES: IChoice[] = [
  {value: 'new', title: 'New'},
  {value: 'triage', title: 'Triage'},
  {value: 'inspected', title: 'Inspected'},
  {value: 'noticeIssued', title: 'Notice Issued'},
  {value: 'warningIssued', title: 'Warning Issued'},
  {value: 'violationIssued', title: 'Violation Issued'},
  {value: 'closed', title: 'Closed'},
]

export const VIOLATION_TYPES: IChoice[] = [
  {value: 'tallGrass', title: 'Tall Grass'},
  {value: 'junkDebris', title: 'Junk / Debris'},
  {value: 'inoperableVehicle', title: 'Inoperable Vehicle'},
  {value: 'structure', title: 'Structure'},
  {value: 'other', title: 'Other'},
]

export const LETTER_TYPES: IChoice[] = [
  {value: 'courtesyNotice', title: 'Courtesy Notice'},
  {value: 'ordinanceNotice', title: 'Ordinance Notice'},
  {value: 'warning', title: 'Warning'},
  {value: 'violation', title: 'Violation'},
  {value: 'caseClosed', title: 'Case Closed'},
]

export const DELIVERY_METHODS: IChoice[] = [
  {value: 'certifiedMail', title: 'Certified Mail'},
  {value: 'regularMail', title: 'Regular Mail'},
  {value: 'inPerson', title: 'In Person'},
  {value: 'posted', title: 'Posted'},
  {value: 'email', title: 'Email'},
]

export const PAYMENT_METHODS: IChoice[] = [
  {value: 'cash', title: 'Cash'},
  {value: 'check', title: 'Check'},
  {value: 'creditCardExternal', title: 'Credit Card (external)'},
]

export const FINE_STATUSES: IChoice[] = [
  {value: 'open', title: 'Open'},
  {value: 'paid', title: 'Paid'},
  {value: 'void', title: 'Void'},
]

export const COMPLAINT_STATUSES: IChoice[] = [
  {value: 'new', title: 'New'},
  {value: 'triaged', title: 'Triaged'},
  {value: 'linked', title: 'Linked'},
  {value: 'dismissed', title: 'Dismissed'},
]

export const GEOCODE_STATUSES: IChoice[] = [
  {value: 'ok', title: 'Ok'},
  {value: 'pending', title: 'Pending'},
  {value: 'failed', title: 'Failed'},
]

/** Timeline entry types: the letter types plus the non-letter touchpoints. */
export const CASE_ACTION_TYPES: IChoice[] = [
  ...LETTER_TYPES,
  {value: 'inspection', title: 'Inspection'},
  {value: 'noteAdded', title: 'Note Added'},
  {value: 'reinspectionScheduled', title: 'Reinspection Scheduled'},
]

/** The title for a stored value, falling back to the raw value when unknown. */
export const labelFor = (choices: IChoice[], value: string | null | undefined): string => {
  if (!value) {
    return ''
  }
  return choices.find(choice => choice.value === value)?.title ?? value
}

/* ---------------------------------------------------------------------------
 * Dates
 *
 * The API serializes every date as an ISO-8601 string (PHP's DateTimeImmutable
 * ->format('c')), and nullable dates come back as null. These wrap the parsing
 * and the null/blank case once so pages never format inline.
 * ------------------------------------------------------------------------- */

const parseApiDate = (value: string | null | undefined): Date | null => {
  if (!value) {
    return null
  }
  const parsed = parseISO(value)
  return isValid(parsed) ? parsed : null
}

export const formatDate = (value: string | null | undefined, fallback: string = '—'): string => {
  const parsed = parseApiDate(value)
  return parsed ? format(parsed, 'MMM d, yyyy') : fallback
}

export const formatDateTime = (value: string | null | undefined, fallback: string = '—'): string => {
  const parsed = parseApiDate(value)
  return parsed ? format(parsed, 'MMM d, yyyy h:mm aaa') : fallback
}

export const formatCurrency = (value: number | null | undefined): string =>
  new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'}).format(value ?? 0)

/**
 * Whole days a cure-period deadline is past, or null when it is not a date or
 * has not passed. Drives the "reinspection due" treatment on case lists and
 * the officer dashboard.
 */
export const daysOverdue = (dueAt: string | null | undefined): number | null => {
  const parsed = parseApiDate(dueAt)
  if (!parsed) {
    return null
  }
  const days = differenceInCalendarDays(new Date(), parsed)
  return days > 0 ? days : null
}

export const waitUntil = ( condition: ()=>boolean ) => {
  return new Promise<void>((resolve/*, reject*/) => {
    const interval = setInterval( () => {
      if( !condition() ) {
        return
      }

      clearInterval( interval )
      resolve()
    }, 100 )
  } )
}
