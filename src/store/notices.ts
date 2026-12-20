// IDs belong to the published notices. Keep them stable across builds and edits.
export type NoticeId = ReturnType<Crypto['randomUUID']>
export const welcomeV2Id: NoticeId = '8ba4032f-0e6b-4123-a7c4-6db71a38abfa'

export function parseDismissals(saved: object): NoticeId[] {
  const ids = new Set<NoticeId>()
  if ('dismissedNoticeIds' in saved && Array.isArray(saved.dismissedNoticeIds)) {
    for (const value of saved.dismissedNoticeIds) {
      if (
        typeof value === 'string' &&
        /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value)
      ) {
        ids.add(value.toLowerCase() as NoticeId)
      }
    }
  }
  if ('welcomeV2' in saved && saved.welcomeV2 === 'dismissed') ids.add(welcomeV2Id)
  return [...ids]
}
