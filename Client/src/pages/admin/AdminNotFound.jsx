import { Compass } from "lucide-react";
import AdminPageHeader from "../../components/admin/AdminPageHeader";
import EmptyState from "../../components/common/EmptyState";
import Button from "../../components/common/Button";
import usePageTitle from "../../hooks/usePageTitle";

/** Shown inside the admin shell for unknown /admin/* URLs. */
export default function AdminNotFound() {
  usePageTitle("Admin · Page Not Found");

  return (
    <>
      <AdminPageHeader
        eyebrow="Admin"
        title="Page Not Found"
        description="The admin page you're looking for doesn't exist or may have moved."
      />
      <div className="rounded-2xl border border-line bg-white p-5 shadow-[0_2px_14px_rgba(15,23,42,0.04)]">
        <EmptyState
          icon={Compass}
          title="404 — nothing here"
          description="Use the sidebar to open the dashboard, products, inventory or inquiries. The customer website is unaffected."
          headingLevel="h2"
          headingClassName="text-[17px]"
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Button to="/admin" variant="blue" shape="rounded" size="sm">
                Back to Dashboard
              </Button>
              <Button to="/admin/products" variant="outline" shape="rounded" size="sm">
                View Products
              </Button>
            </div>
          }
          className="border-0 bg-transparent"
        />
      </div>
    </>
  );
}
