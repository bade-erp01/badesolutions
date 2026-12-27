"use client";
import React, { useEffect, useState } from 'react';
import moment from 'moment';
import { toastInfo } from '@/lib/feedback';
import { safeUrl } from '@/lib/security/safeUrl';

const SubscriptionReminder = ({ Business }) => {
  const [daysLeft, setDaysLeft] = useState(null);

  useEffect(() => {
    if (moment(Business?.subscriptionEndDate).isValid()) {
      const diffDays = moment(Business?.subscriptionEndDate).diff(moment(), 'days');

      // a business in its first two weeks has just paid or started its trial: only a close end is news to it
      const isNew = Date.now() - Date.parse(Business?.activationAt || "") < 14 * 86400000;

      if (diffDays >= 0 && diffDays < 30 && !(isNew && diffDays > 7)) {
        setDaysLeft(diffDays);

        const logo = safeUrl(Business.companyLogo, "");
        toastInfo(Business.companyName, {
          id: 'subscription-reminder', // one on screen, however often this mounts
          position: 'bottom-right',
          duration: 10000,
          description: (
            <span className="flex items-center gap-3 text-left">
              {logo ? (
                <img src={logo} alt="Company Logo" className="h-10 w-10 shrink-0 rounded-full" />
              ) : null}
              <span>Your subscription expires in <strong>{diffDays}</strong> day(s)</span>
            </span>
          ),
        });
      }
    }
  }, [Business?.subscriptionEndDate, Business?.activationAt]);

  return null; // This component only triggers the toast
};

export default SubscriptionReminder;
