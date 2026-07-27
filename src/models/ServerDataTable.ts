import {isEqual, cloneDeep} from "lodash";

export interface IServerDataTableSortGroup {
  key: string,
  order?: boolean | 'asc' | 'desc'
}

export type TServerDataTableFilters = Record<string, string | string[] | undefined | null>

export interface IServerDataTableOptions {
  filters?: TServerDataTableFilters | undefined,
  page?: number | undefined,
  itemsPerPage?: number | undefined,
  sortBy?: IServerDataTableSortGroup[] | undefined,
  groupBy?: IServerDataTableSortGroup[] | undefined
}

export default class ServerDataTable {
  itemsPerPage: number = 100
  page: number = 1
  totalItems: number = 0
  sortBy: IServerDataTableSortGroup[] = []
  groupBy: IServerDataTableSortGroup[] = []
  filters: TServerDataTableFilters | undefined
  callback: ()=>void = async (): Promise<void> => {
  }

  constructor(callback: ()=>void = async (): Promise<void> => {
  }, options: IServerDataTableOptions | undefined = undefined) {
    if (options && options.sortBy) {
      this.sortBy = options.sortBy
    }
    if (options && options.groupBy) {
      this.groupBy = options.groupBy
    }
    if (options && options.filters) {
      this.filters = cloneDeep(options.filters)
    }
    if (options && options.itemsPerPage) {
      this.itemsPerPage = options.itemsPerPage
    }
    if (options && options.page) {
      this.page = options.page
    }
    this.callback = callback
  }

  public updateValues = (options: IServerDataTableOptions) => {
    console.log('update values')

    let change = false
    if (options.itemsPerPage && this.itemsPerPage != options.itemsPerPage) {
      console.log('items per page not equal')
      this.itemsPerPage = options.itemsPerPage
      change = true
    }
    if (options.page && this.page != options.page) {
      console.log('page not equal')
      this.page = options.page
      change = true
    }
    if (options.filters && !isEqual( cloneDeep(options.filters), cloneDeep(this.filters))) {
      console.log('filters not equal')
      this.filters = cloneDeep(options.filters)
      change = true
    }
    if (options.sortBy && !isEqual( cloneDeep(options.sortBy), cloneDeep(this.sortBy))) {
      console.log('sort by not equal')
      this.sortBy = options.sortBy
      change = true
    }
    if (options.groupBy && !isEqual( cloneDeep(options.groupBy), cloneDeep(this.groupBy))) {
      console.log('group by not equal')
      console.log(cloneDeep(options.groupBy))
      console.log(cloneDeep(this.groupBy))
      this.groupBy = options.groupBy
      change = true
    }

    if(change) {
      console.log('get - options not equal')
      console.log(this)
      console.log(options)
      this.callback()
    }
  }

  public updateFilters = (filters: TServerDataTableFilters | undefined, runChangeIfNeeded:boolean=true, force:boolean=true) => {
    console.log('update filters')

    let change = false
    if(!isEqual(cloneDeep(this.filters), cloneDeep(filters))) {
      this.page = 1
      this.totalItems = 0
      this.filters = cloneDeep(filters)
      change = true
    }

    if((change && runChangeIfNeeded) || force) {
      this.callback()
    }
  }

  public setTotalItems = (totalItems: number) => {
    this.totalItems = totalItems
  }

  public getUrl = (baseUrl: string) => {
    const urlParts = []

    if (this.filters) {
      for (const key in this.filters) {
        if (this.filters[key] === null || this.filters[key] === undefined) {
          continue;
        }

        if (Array.isArray(this.filters[key])) {
          if (this.filters[key].length == 0) {
            continue
          }

          for (const i in this.filters[key]) {
            if (this.filters[key] === null || this.filters[key] === undefined) {
              continue;
            }
            urlParts.push(key + '[]=' + this.filters[key][i])
          }
        } else {
          urlParts.push(key + '=' + this.filters[key])
        }
      }
    }

    if (this.groupBy) {
      for (const groupBy of this.groupBy) {
        urlParts.push('groupBy[]=' + groupBy.key + '|' + groupBy.order)
      }
    }

    if (this.sortBy) {
      for (const sortBy of this.sortBy) {
        urlParts.push('sortBy[]=' + sortBy.key + '|' + sortBy.order)
      }
    }

    const urlJoin = baseUrl.includes('?') ? '&' : '?';

    return baseUrl + urlJoin + 'limit=' + this.itemsPerPage + '&page=' + this.page + '&' + urlParts.join('&')
  }

  public getIndexKey = (baseUrl: string = '') => {
    return this.getUrl(baseUrl)
  }

}
