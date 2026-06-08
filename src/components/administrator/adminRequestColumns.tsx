export const adminRequestColumns = [

  {
    key: "superAdmin",
    label: "Super Admin",
  },

  {
    key: "country",

    label: "Country",

    render: (row: any) => {

      return (

        <div className="flex items-center gap-2">

          <span className="text-lg">
            {row.flag}
          </span>

          <span>
            {row.country}
          </span>

        </div>
      );
    },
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
    label: "Expiry",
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

  // ACTIONS
  {
    key: "actions",

    label: "Actions",

    render: (row: any) => {

      return (

        <div className="flex items-center gap-2">

          {row.status === "Requested" && (

            <>
              <button
                onClick={() =>
                  row.onAction("accept", row)
                }
                className="
        px-2
        py-1
        rounded
        text-xs
        bg-green-100
        text-green-700
      "
              >
                Accept
              </button>

              <button
                onClick={() =>
                  row.onAction("reject", row)
                }
                className="
        px-2
        py-1
        rounded
        text-xs
        bg-red-100
        text-red-700
      "
              >
                Reject
              </button>
            </>
          )}

          {row.status === "Active" && (

            <>
              <button
                onClick={() =>
                  row.onAction(
                    "suspend",
                    row
                  )
                }
                className="
                  px-2
                  py-1
                  rounded
                  text-xs
                  bg-orange-100
                  text-orange-700
                "
              >

                Suspend

              </button>

            </>
          )}

          {row.status === "Suspended" && (

            <button
              onClick={() =>
                row.onAction(
                  "unsuspend",
                  row
                )
              }
              className="
                px-2
                py-1
                rounded
                text-xs
                bg-green-100
                text-green-700
              "
            >

              Unsuspend

            </button>
          )}

        </div>
      );
    },
  },
];