import Image from "next/image";
import Link from "next/link";
import { LoginForm } from "@/features/auth/components/login-form";

export const dynamic = "force-dynamic";

const Page = async () => {
  return <LoginForm />;
};

export default Page;
