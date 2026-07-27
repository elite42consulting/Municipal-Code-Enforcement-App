import ObjectID from "bson-objectid";
import {format} from "date-fns";

export interface IUploadQueueTask {
  id: string
  dateTime: string
  url: string
  body: unknown
  running: boolean
  complete: boolean
  error:boolean,
  message:string
}
export interface IUploadQueueTaskDb {
  id: string
  dateTime: string
  url: string
  bodyJSON: string
}

export function UploadQueueTask(url: string, requestBody: unknown): IUploadQueueTask {
  return {
    id: (new ObjectID()).toHexString(),
    dateTime: format(new Date(), 'MMM d, yyyy h:mmaaa'),
    url: url,
    body: requestBody,
    running: false,
    complete: false,
    error: false,
    message: ''
  }
}
export function UploadQueueTaskFromDb(uploadTaskDb: IUploadQueueTaskDb): IUploadQueueTask {
  return {
    id: uploadTaskDb.id,
    dateTime: uploadTaskDb.dateTime,
    url: uploadTaskDb.url,
    body: JSON.parse( uploadTaskDb.bodyJSON ),
    running: false,
    complete: false,
    error: false,
    message: ''
  }
}

export function UploadQueueTaskDb( uploadTask: IUploadQueueTask ): IUploadQueueTaskDb {
  return {
    id: uploadTask.id,
    dateTime: uploadTask.dateTime,
    url: uploadTask.url,
    bodyJSON: JSON.stringify( uploadTask.body )
  }
}


export interface IDownloadQueue {
  name: string,
  id: string,
  tasks: IDownloadQueueTask[]
  waitUntilFinished: string[]
  running: boolean
  complete: boolean
  error:boolean,
  message:string
}

export interface IDownloadQueueTask {
  id: string
  title: string
  dateTime: string
  method: () => Promise<void>
  running: boolean
  complete: boolean
  error:boolean,
  message:string
}

export function DownloadQueue(tasks: IDownloadQueueTask[] = [], waitUntilFinished: string[] = [], name: string = ''): IDownloadQueue {
  return {
    name:name,
    id: (new ObjectID()).toHexString(),
    tasks,
    waitUntilFinished,
    running: false,
    complete: false,
    error: false,
    message: ''
  }
}

export function DownloadQueueTask(title: string, method: () => Promise<void>): IDownloadQueueTask {
  return {
    id: (new ObjectID()).toHexString(),
    title,
    dateTime: format(new Date(), 'MMM d, yyyy h:mmaaa'),
    method,
    running: false,
    complete: false,
    error: false,
    message: ''
  }
}
