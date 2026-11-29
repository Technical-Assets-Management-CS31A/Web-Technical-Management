import { Outlet } from "@tanstack/react-router";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Sidebar from "../../../components/Sidebar";
import AdminNotificationListener from "../../../components/AdminNotificationListener";

type HomeViewProps = {
  isStaff: boolean;
};

/** The signed-in layout: sidebar, toasts and the page outlet. No data fetching here. */
export default function HomeView({ isStaff }: HomeViewProps) {
  return (
    <div className="layout-container group/layout relative min-h-screen w-full">
      <ToastContainer
        position="top-right"
        autoClose={5000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
        limit={4}
        style={{ zIndex: 9999, minWidth: 320 }}
      />

      {/* Live event listener for staff and admins only */}
      {isStaff && <AdminNotificationListener />}

      <Sidebar />

      {/* Room for the rail: 68px collapsed, 260px while it is hovered or holds keyboard focus, timed with its width transition. */}
      <main className="w-full min-w-0 transition-[padding] duration-300 lg:pl-[68px] lg:group-has-[[data-rail]:hover]/layout:pl-[260px] lg:group-has-[[data-rail]_:focus-visible]/layout:pl-[260px]">
        <Outlet />
      </main>
    </div>
  );
}
