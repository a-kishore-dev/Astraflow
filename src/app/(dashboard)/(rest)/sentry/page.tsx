import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth-utils";
import { getUserSentryProjectDetails } from "@/lib/sentry-user";

export const dynamic = "force-dynamic";

const Page = async () => {
  const session = await requireAuth();
  const details = await getUserSentryProjectDetails(session.user.id);

  if (!details?.projectUrl) {
    redirect("/credentials/new");
  }

  redirect(details.projectUrl);
};

export default Page;
