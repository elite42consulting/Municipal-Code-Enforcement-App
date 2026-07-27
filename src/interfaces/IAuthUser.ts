export default interface IAuthUser {
  email: string
  externalId: string
  externalProvider: string
  name: string
  roles: string[]
  userId: string
  username: string
}
