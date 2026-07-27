import IMetaDb from "@/interfaces/api/IMetaDb";
import IMetaField from "@/interfaces/api/IMetaField";
import IMetaUi from "@/interfaces/api/IMetaUi";
import IPayment from "@/interfaces/api/IPayment";

/**
 * \app\models\fine — a monetary fine on a case. Fines are created by the
 * workflow's issueViolation transition, so the app never POSTs a new fine; it
 * records payments (POST /fine/{id}/payment) and voids (POST /fine/{id}/void).
 */
export default interface IFine {
  _id: string
  caseId: string
  municipalityId: string
  propertyId: string
  caseNumber: string
  propertyAddress: string
  amount: number
  status: string
  issuedAt: string
  dueAt: string | null
  courtDate: string | null
  payments: IPayment[]
  _meta: {
    fields: {
      _id: IMetaField
      caseId: IMetaField
      municipalityId: IMetaField
      propertyId: IMetaField
      caseNumber: IMetaField
      propertyAddress: IMetaField
      amount: IMetaField
      status: IMetaField
      issuedAt: IMetaField
      dueAt: IMetaField
      courtDate: IMetaField
      payments: IMetaField
    }
    db?: IMetaDb | null
  },
  ui: IMetaUi,
  db: IMetaDb | undefined | null
}

export const fineAmountPaid = (fine: IFine | null | undefined): number =>
  (fine?.payments ?? []).reduce((sum, payment) => sum + payment.amount, 0)

export const fineBalance = (fine: IFine | null | undefined): number =>
  Math.max(0, (fine?.amount ?? 0) - fineAmountPaid(fine))
