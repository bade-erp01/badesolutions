// The Stores page's action menu, shared by V4 and V5. `base`: "/<business>/V4" or "/V5".
import Link from "next/link";
import ExcelDownloadBtn from "@/app/Components/ExcelDownloadBtn";
import Notch from "@/app/Components/Notch";
import {
  ShoppingBagIcon,
  UserGroupIcon,
  ShoppingCartIcon,
  ClipboardDocumentCheckIcon,
  PlusCircleIcon,
  WrenchScrewdriverIcon,
} from "@heroicons/react/24/outline";

export default function StoreMenu({ base, userData, stores }) {
  return (
    <Notch>
      {userData?.user?.isAdmin && (
        <Link
          href={`${base}/Forms/store`}
          className="flex items-center text-xs gap-3 p-3 rounded-md hover:bg-gray-700 transition"
        >
          <PlusCircleIcon className="h-6 w-6" />
          <span className="text-xs">New Store</span>
        </Link>
      )}

      {(userData?.user?.raiseLpo || userData?.user?.editVendor) && (
        <Link
          href={`${base}/vendor/vendor`}
          className="flex items-center text-xs gap-3 p-3 rounded-md hover:bg-gray-700 transition"
        >
          <UserGroupIcon className="h-6 w-6" />
          <span className="text-xs">Vendors Management</span>
        </Link>
      )}

      {(userData?.user?.raiseLpo || userData?.user?.allowInternalTransfers) && (
        <>
          <Link
            href={`${base}/transits/transits`}
            className="flex items-center text-xs gap-3 p-3 rounded-md hover:bg-gray-700 transition"
          >
            <ShoppingCartIcon className="h-6 w-6" />
            <span className="text-xs">Goods in Transit</span>
          </Link>

          <Link
            href={`${base}/purchases/purchases`}
            className="flex items-center text-xs gap-3 p-3 rounded-md hover:bg-gray-700 transition"
          >
            <ShoppingBagIcon className="h-6 w-6" />
            <span className="text-xs">Purchase Order</span>
          </Link>

          <Link
            href={`${base}/product-transfer/product-transfer`}
            className="flex items-center text-xs gap-3 p-3 rounded-md hover:bg-gray-700 transition"
          >
            <ClipboardDocumentCheckIcon className="h-6 w-6" />
            <span className="text-xs">Product Transfer</span>
          </Link>
        </>
      )}

      {/* paid add-on: the page explains when the business doesn't have it */}
      {(userData?.user?.isAdmin || userData?.user?.editProduct || userData?.user?.wareHouseManager || userData?.user?.isAccountant || userData?.user?.isCFO) && (
        <Link
          href={`${base}/manufacturing/manufacturing`}
          className="flex items-center text-xs gap-3 p-3 rounded-md hover:bg-gray-700 transition"
        >
          <WrenchScrewdriverIcon className="h-6 w-6" />
          <span className="text-xs">Manufacturing</span>
        </Link>
      )}

      {stores.length > 0 && (
        <ExcelDownloadBtn data={stores} page="store" />
      )}
    </Notch>
  );
}
