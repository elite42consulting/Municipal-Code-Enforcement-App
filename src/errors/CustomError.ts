class CustomError extends Error {
  message: string;
  code: number;
  data: unknown;
  guid: string;

  constructor(message: string, code: number = 0, data: unknown = {}, guid: string = '') {
    // Pass remaining arguments (including vendor specific ones) to parent constructor
    super(message)
    this.name = this.constructor.name;

    // Maintains proper stack trace for where our error was thrown (only available on V8)
    const ErrorWithCapture = Error as ErrorConstructor & {
      captureStackTrace?: (targetObject: object, constructorOpt?: unknown) => void
    }
    if (ErrorWithCapture.captureStackTrace) {
      ErrorWithCapture.captureStackTrace(this, CustomError)
    }

    // Custom debugging information
    this.message = message
    this.code = code
    this.data = data
    this.guid = guid
  }
}

export default CustomError;
