import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import EmployeeMasterchartClient from "@/components/dashboard/manager/EmployeeMasterchartClient";

export default async function EmployeeMasterchartPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  if (session.user.role === "superadmin") {
    redirect("/superadmin-dashboard");
  }

  if (session.user.role === "employee") {
    redirect("/employee-dashboard");
  }

  return <EmployeeMasterchartClient />;
}
