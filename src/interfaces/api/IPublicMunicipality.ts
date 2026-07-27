/**
 * The allowlist projection returned by the API's publicMunicipality controller
 * (`GET /public/municipality[/{code}]`) — town identity, mailing address,
 * public contact details and branding, nothing internal. Municipalities are
 * keyed by `code` on the public surface, the same key `POST /public/tip` takes,
 * so a town can link to these pages without knowing any object id.
 *
 * This is a hand-built projection, not a serialized model, so it carries no
 * `_meta` and cannot be bound to server-driven form metadata.
 */
export default interface IPublicMunicipality {
  code: string
  name: string
  mailingAddress: {
    line1: string
    line2: string
    city: string
    state: string
    zip: string
  }
  phone: string
  email: string
  websiteUrl: string
  primaryColorHex: string
  hasLogo: boolean
  logoUrl: string | null
}
