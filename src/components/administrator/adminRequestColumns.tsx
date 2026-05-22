// src/components/administrator/adminRequestColumns.ts

export const adminRequestColumns = [

  {
    key: "superAdmin",
    label: "Super Admin",
  },

  {
    key: "adminId",
    label: "Admin ID",
  },

  {
    key: "country",
    label: "Country",
  },

  {
    key: "company",
    label: "Company",
  },

  {
    key: "email",
    label: "Email",
  },

  {
    key: "duration",
    label: "Duration",
  },

  {
    key: "status",

    label: "Status",

    render: (row: any) => {

      const styles: any = {

        Requested:
          "bg-yellow-100 text-yellow-700 border border-yellow-200",

        Suspended:
          "bg-orange-100 text-orange-700 border border-orange-200",
        Active:
          "bg-green-100 text-green-700 border border-green-200",

        Rejected:
          "bg-red-100 text-red-700 border border-red-200",
      };

      return (

        <div
          className={`
            inline-flex
            items-center
            justify-center
            px-3
            py-1
            rounded-full
            text-xs
            font-semibold
            min-w-[90px]
            ${styles[row.status]}
          `}
        >

          {row.status}

        </div>

      );
    },
  },
];