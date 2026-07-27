import CustomError from "@/errors/CustomError";


export default class LogicError extends CustomError {
  constructor(message:string, code:number=0, data:unknown={}, guid:string='') {
    // Pass remaining arguments (including vendor specific ones) to parent constructor
    super( message, code, data, guid )
  }
}
