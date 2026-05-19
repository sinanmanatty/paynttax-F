
import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

export default function SA_SettingsPage() {


    return (
        <Layout>
            <div className="space-y-3">
                <Breadcrumb type="SettingsPage" />
                <MineWhiteBody>
                    <div className=" flex items-center justify-center min-h-[70vh]">
                        <div className="relative flex items-center justify-center">
                            {/* Glow Background */}
                            <div className="" />
                            {/* Animated Settings Title */}
                            <h1 className="relative text-5xl font-extrabold tracking-wide text-gray-700 animate-bounce drop-shadow-lg">
                                ⚙️ Settings
                            </h1>
                        </div>
                    </div>
                </MineWhiteBody>
            </div>
        </Layout>
    );
}