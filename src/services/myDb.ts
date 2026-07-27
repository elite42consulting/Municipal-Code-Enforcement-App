import Dexie, {type EntityTable} from 'dexie';
import {IUploadQueueTaskDb} from "@/interfaces/IDataSync";
import {IAccessRefreshToken} from "@/interfaces/IAccessRefreshToken";
import {IResponseCache} from "@/interfaces/IResponseCache";


const myDb = new Dexie('CODE_ENFORCEMENT') as Dexie & {
  uploadQueueTask: EntityTable<
    IUploadQueueTaskDb,
    'id' // primary key "id" (for the typings only)
  >;
  accessRefresh: EntityTable<
    IAccessRefreshToken,
    'id' // primary key "id" (for the typings only)
  >;
  responseCache: EntityTable<
    IResponseCache,
    'id' // primary key "id" (for the typings only)
  >;
};

// Schema declaration:
myDb.version(1).stores({
  uploadQueueTask: 'id, dateTime, url, bodyJSON',
  accessRefresh: 'id, accessToken, refreshToken',
  responseCache: 'id, status, statusText, headers, body'
});

export {myDb};
