// "Powered by BADE ERP": every user of this app sees where it comes from, with a link to the
// main ERP for their own business.
const ERP_URL = "https://badesolutions.com.ng/?ref=merchant-app";

export default function PoweredByBade({ className = "" }) {
  return (
    <p className={`text-center text-xs text-p-muted ${className}`}>
      Powered by{" "}
      <a href={ERP_URL} target="_blank" rel="noopener" className="font-semibold text-p-ink underline-offset-2 hover:underline">
        BADE ERP
      </a>
      {" "}· Run your own business on BADE
    </p>
  );
}
