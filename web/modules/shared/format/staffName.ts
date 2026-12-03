export function toStaffName(account: {
  email: string | null;
  full_name: string;
}): string {
  const emailName = account.email?.split("@")[0] ?? "";
  return account.full_name || emailName;
}
