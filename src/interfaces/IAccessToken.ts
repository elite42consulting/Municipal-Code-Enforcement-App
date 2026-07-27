import {JwtPayload} from "jwt-decode";
import IAuthUser from "@/interfaces/IAuthUser";

export type IAccessToken = JwtPayload & {
  data: IAuthUser
};
