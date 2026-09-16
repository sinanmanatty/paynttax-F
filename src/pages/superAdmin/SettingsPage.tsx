import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

export default function SA_SettingsPage() {
  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="settings" />
        <MineWhiteBody>
          <div className="flex min-h-[70vh] items-center justify-center px-3 text-center">
            <div className="relative flex items-center justify-center">
              {/* Glow Background */}
              <div className="" />
              {/* Animated Settings Title */}
              <h1 className="relative animate-bounce text-3xl font-extrabold tracking-wide text-gray-700 drop-shadow-lg sm:text-5xl">
                ⚙️ Settings
              </h1>
            </div>
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}
