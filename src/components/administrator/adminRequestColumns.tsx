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
          <span className="text-lg">{row.flag}</span>

          <span>{row.country}</span>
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
        Requested: "bg-yellow-100 text-yellow-700 border border-yellow-200",

        Suspended: "bg-orange-100 text-orange-700 border border-orange-200",

        Active: "bg-green-100 text-green-700 border border-green-200",

        Rejected: "bg-red-100 text-red-700 border border-red-200",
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

  // Approve/reject/suspend the admin's ACCOUNT — separate from the generic
  // "ACTIONS" column (print/expand) NormalTable renders on the right.
  // Both were previously labeled "Actions"/"ACTIONS", virtually
  // indistinguishable at a glance. Renamed so it's obvious these are two
  // different things.
  {
    key: "accountAction",

    label: "Account Status",

    render: (row: any) => {
      // row.actionPending (set by AdminRequestsPage from actionPendingId)
      // disables buttons while THIS row's accept/reject/unsuspend request
      // is in flight — prevents double-submit from a fast double-click.
      // Suspend/Reject route through the confirm popup, which has its own
      // separate loading state, so they're only disabled here too for
      // visual consistency while any action on the row is running.
      const pending = Boolean(row.actionPending);
      return (
        <div className="flex items-center gap-2">
          {row.status === "Requested" && (
            <>
              <button
                onClick={() => row.onAction("accept", row)}
                disabled={pending}
                className="
        px-2
        py-1
        rounded
        text-xs
        bg-green-100
        text-green-700
        disabled:cursor-not-allowed
        disabled:opacity-50
      "
              >
                Accept
              </button>

              <button
                onClick={() => row.onAction("reject", row)}
                disabled={pending}
                className="
        px-2
        py-1
        rounded
        text-xs
        bg-red-100
        text-red-700
        disabled:cursor-not-allowed
        disabled:opacity-50
      "
              >
                Reject
              </button>
            </>
          )}

          {row.status === "Active" && (
            <>
              <button
                onClick={() => row.onAction("suspend", row)}
                disabled={pending}
                className="
                  px-2
                  py-1
                  rounded
                  text-xs
                  bg-orange-100
                  text-orange-700
                  disabled:cursor-not-allowed
                  disabled:opacity-50
                "
              >
                Suspend
              </button>
            </>
          )}

          {row.status === "Suspended" && (
            <button
              onClick={() => row.onAction("unsuspend", row)}
              disabled={pending}
              className="
                px-2
                py-1
                rounded
                text-xs
                bg-green-100
                text-green-700
                disabled:cursor-not-allowed
                disabled:opacity-50
              "
            >
              {pending ? "Working…" : "Unsuspend"}
            </button>
          )}
        </div>
      );
    },
  },
];
