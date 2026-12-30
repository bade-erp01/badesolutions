import React from "react";
import SingleEmployeeView from "./page";
import { Dencrypt } from "../../../../../../../Functions/Functions";
import { serverApi } from "@/lib/serverApi";
import { fetchUser } from "../../../../../../../Functions/useerDataRefresh";
import CalendarDemo from "@/app/Components/calendar"


// why the profile didn't open, instead of an error page
function ProfileUnavailable({ status, error }) {
  const [title, text] =
    status === 404 ? ["Profile not found", "This person isn't on this business's staff list."]
    : status === 403 ? ["You can't open this profile", error || "Only administrators and HR can open a colleague's profile."]
    : ["This profile couldn't be loaded", "Check your connection, then refresh the page."];
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

export default async function layout({ children, params }) {
  const Params = await params;
  const userInfo = await fetchUser();
  const userReq = await serverApi(`/api/user/${Params.id}`);

  const response = userReq.data || {};

  const data = Dencrypt(response.employee);
  if (!data) return <ProfileUnavailable status={userReq.status} error={userReq.error} />;
  const custList = Dencrypt(response.cust);
  const StoreList = Dencrypt(response.stores);

  // businesses this admin can assign (own + given), from the backend
  const tenantsReq = await serverApi("/api/assignable-tenants");
  const businessData = tenantsReq.ok && Array.isArray(tenantsReq.data) ? tenantsReq.data : [];

  return (
    <div className="flex flex-col min-w-0">
        <main className="flex-1 min-w-0">
              <SingleEmployeeView
                userInfo={userInfo.user}
                businessInfo={userInfo.business}
                Backdata={data}
                module={Params?.module}
                businessData={businessData}
                storeList={StoreList}
                custList={custList || []}
              />
        </main>
      </div>
  );
}
