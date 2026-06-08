export const companyColumns = [

  {
    key: "company_name",
    label: "Company",
  },

  {
    key: "admin_name",
    label: "Admin",
  },

  {
    key: "username",
    label: "Username",
  },

  {
    key: "email",
    label: "Email",
  },

  {
    key: "allowed_users",
    label: "Users",
  },

  {
    key: "allowed_branches",
    label: "Branches",
  },

  {
    key: "expiry",
    label: "Expiry",
  },

  {
    key: "status",

    label: "Status",

    render: (row: any) => {

      const statusStyles: any = {

        Active:
          "bg-green-100 text-green-700 border border-green-200",

        Suspended:
          "bg-red-100 text-red-700 border border-red-200",

        Requested:
          "bg-yellow-100 text-yellow-700 border border-yellow-200",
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
            min-w-[95px]
            ${statusStyles[row.status]}
          `}
        >

          {row.status}

        </div>
      );
    },
  },
];