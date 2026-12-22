"use client"

import {useState} from 'react'
import { askFor } from "@/lib/feedback";
import api from "@/lib/api";
import { useRouter } from 'next/navigation';
import {ErrorMessage,plsWait,SuccessToast} from "../../../Functions/Mics"
import {
  TicketIcon
} from "@heroicons/react/24/outline";

export default function TaskAssigner({users, userInfo}) {
    const navigation = useRouter()
    const [userList] = useState(users || [])

    const scheduleActivity = async () => {
        const values = await askFor({
            title: "Schedule an Activity",
            fields: [
                {
                    name: "activity",
                    label: "Activity",
                    type: "select",
                    placeholder: "Select Activity",
                    options: [
                        { value: "Meeting", label: "📅 Meeting" },
                        { value: "Call", label: "📞 Call" },
                        { value: "Visitation", label: "👤 Visitation" },
                        { value: "Raise Bill", label: "📋 Raise Bill" },
                        { value: "Collect Payment", label: "💳 Collect Payment" },
                        { value: "Send Invoice", label: "📧 Send Invoice" },
                        { value: "Others", label: "🔧 Others" },
                    ],
                },
                {
                    name: "assignTo",
                    label: "Assign To",
                    type: "select",
                    placeholder: "Select assignee",
                    options: userList.map((emp) => ({ value: emp._id, label: `${emp.firstName} ${emp.lastName}` })),
                },
                { name: "datetime", label: "Date", type: "date" },
                { name: "notes", label: "Additional Notes", type: "textarea", placeholder: "Add any additional notes..." },
            ],
            confirmText: "Schedule Activity",
            cancelText: "Cancel",
            validate: ({ activity, assignTo, datetime, notes }) => {
                if (!activity || !assignTo || !datetime || !notes) {
                    return "Please fill out all fields before scheduling.";
                }
                return undefined;
            },
        });

        if (values) {
            plsWait("");
            try {
                const data = await api.put(
                    `/api/Activity_Schedula/${userInfo.user._id}`,
                    {
                        ...values,
                        creatorID: `${userInfo.user.firstName} ${userInfo.user.lastName}` ,
                    }
                );
                if (!data.ok) throw new Error(data.error);
                SuccessToast(data.data.message);
                navigation.refresh();
            } catch (error) {
                ErrorMessage("Failed to schedule activity.");
            }
        }
    };

    return (
        <span onClick={scheduleActivity} className="flex items-center gap-3 p-3 rounded-md hover:bg-gray-700 transition">
          <TicketIcon className="h-5 w-5 text-white" />
          <span className="text-xs">Schedule Activity</span>
        </span>
    );
}