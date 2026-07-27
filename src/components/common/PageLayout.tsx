import { useLanguage } from "../../i18n";
import Layout from "../layout/Layout";

type Props = {
  title: string;
  children?: React.ReactNode;
};

const PageLayout = ({ title, children }: Props) => {
  const { t } = useLanguage();

  return (
    <Layout>
      {/* HEADER */}
      <div className="mb-4">
        <h1 className="text-2xl font-semibold text-gray-800">{t(title)}</h1>
        <p className="text-sm text-gray-500">
          {t("Manage your page here", { title: t(title).toLowerCase() })}
        </p>
      </div>

      {/* CONTENT */}
      <div className="bg-white rounded-xl shadow p-4">{children}</div>
    </Layout>
  );
};

export default PageLayout;
