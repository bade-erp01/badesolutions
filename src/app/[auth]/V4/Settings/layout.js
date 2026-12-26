import React from "react";
import SettingsPage from "./page";
import { fetchUser } from "../../../../../Functions/useerDataRefresh";
import { serverApi } from "@/lib/serverApi";

export default async function layout({ children }) {
  const userData = await fetchUser();
  const businessInfo = userData.business;
  const baseUrl = process.env.EXPRESS_PRIVATE_URL;

  // Staff and stores are read fresh every time: kept here for 10 minutes, a new member of staff
  // didn't show on Users & permissions. The backend keeps its own copy and drops it on every
  // change, so this stays quick. The customer list (long, only used to pick one) is kept 10 minutes.
  const cacheOptions = { next: { revalidate: 600, tags: ["settings-data"] } };

  const [usersRes, customersRes, storeRes] = await Promise.all([
    serverApi("/api/Users"),
    serverApi("/api/crm", cacheOptions),
    serverApi("/api/Stores"),
  ]);

  const [userList, customerList, storeList] = [
    usersRes.data,
    customersRes.data,
    storeRes.data,
  ];

  return (
    <SettingsPage
      userList={userList}
      customerList={customerList}
      storeList={storeList}
      userData={userData}
      businessInfo={businessInfo}
      baseUrl={baseUrl}
    />
  );
}