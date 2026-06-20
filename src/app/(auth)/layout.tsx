import { AuthLayout } from "../../features/auth/components/auth-layout";
import { requireUnauth } from "../../lib/auth-utils";

export const dynamic = "force-dynamic";

const Layout = async ({ children }: { children: React.ReactNode }) => {
  await requireUnauth();
  return <AuthLayout>{children}</AuthLayout>;
};

export default Layout;
