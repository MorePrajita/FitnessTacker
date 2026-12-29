
import { useEffect, useState } from 'react';
import api, { errorMessage } from '../configs/api';
import toast from 'react-hot-toast';

interface AdminUser {
  _id: string;
  name?: string;
  email?: string;
  isAdmin?: boolean;
  createdAt?: string;
  physicalData?: { age?: number; weight?: number; height?: number; goal?: string };
}

const UserManagement = () => {

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterGoal, setFilterGoal] = useState("all");

  useEffect(() => {

    const fetchUsers = async () => {

      try {

        const { data } = await api.get('/admin/users');

        setUsers(
          Array.isArray(data.users)
            ? data.users
            : []
        );

      } catch (err) {

        toast.error(errorMessage(err, "Could not load users"));

        setUsers([]);
      }
    };

    fetchUsers();

  }, []);

  // FILTER USERS
  const filteredUsers = Array.isArray(users)
    ? users.filter((u) => {

        const matchesName = (u.name || "")
          .toLowerCase()
          .includes(searchTerm.toLowerCase());

        const userGoal = (
          u.physicalData?.goal || "not set"
        )
          .toLowerCase()
          .trim();

        const matchesGoal =
          filterGoal === "all" ||
          userGoal === filterGoal;

        return matchesName && matchesGoal;

      })
    : [];

  // DOWNLOAD CSV
  const downloadCSV = () => {

    const headers =
      "UserID,Name,Email,Age,Weight,Goal,Role\n";

    const rows = filteredUsers
      .map((u) => {

        const age =
          u.physicalData?.age || 'N/A';

        const weight =
          u.physicalData?.weight || 'N/A';

        const goal =
          u.physicalData?.goal || 'Not Set';

        const role =
          u.isAdmin ? 'Admin' : 'User';

        return `${u._id},${u.name},${u.email},${age},${weight},${goal},${role}`;

      })
      .join("\n");

    const blob = new Blob(
      [headers + rows],
      { type: 'text/csv' }
    );

    const url =
      window.URL.createObjectURL(blob);

    const a = document.createElement('a');

    a.href = url;

    a.download =
      `User_Report_${new Date().toLocaleDateString()}.csv`;

    a.click();
  };

  // DELETE USER
  const handleDelete = async (
    userId: string,
    userName: string
  ) => {

    if (
      !window.confirm(
        `Are you sure you want to delete ${userName}?`
      )
    ) return;

    try {

      await api.delete(`/admin/users/${userId}`);

      setUsers((prevUsers) =>
        prevUsers.filter(
          (u) => u._id !== userId
        )
      );

      toast.success(
        `${userName} deleted successfully`
      );

    } catch (err) {

      toast.error(errorMessage(err, "Delete failed"));
    }
  };

  return (

    <div className="p-6 bg-gray-800 min-h-screen text-white">

      <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">

        <h2 className="text-2xl font-bold">
          User Management
        </h2>

        <div className="flex gap-2">

          <input
            type="text"
            placeholder="Search by name..."
            className="bg-gray-700 border border-gray-600 rounded px-4 py-2 text-sm focus:outline-none focus:border-brand-500 text-white"
            onChange={(e) =>
              setSearchTerm(e.target.value)
            }
          />

          <select
            className="bg-gray-700 border border-gray-600 rounded px-4 py-2 text-sm text-white"
            onChange={(e) =>
              setFilterGoal(e.target.value)
            }
            value={filterGoal}
          >
            <option value="all">
              All Goals
            </option>

            <option value="lose">
              Lose Weight
            </option>

            <option value="gain">
              Gain Weight
            </option>

            <option value="maintain">
              Maintain
            </option>

          </select>

          <button
            onClick={downloadCSV}
            className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded text-sm font-medium transition"
          >
            Download CSV
          </button>

        </div>
      </div>

      <div className="bg-gray-700 rounded-lg shadow-lg overflow-x-auto">

        <table className="w-full text-left border-collapse">

          <thead className="bg-gray-900 text-gray-400 uppercase text-xs font-semibold">

            <tr>

              <th className="p-4 border-b border-gray-600">
                User Details
              </th>

              <th className="p-4 border-b border-gray-600">
                Age / Weight
              </th>

              <th className="p-4 border-b border-gray-600">
                Goal
              </th>

              <th className="p-4 border-b border-gray-600">
                Role
              </th>

              <th className="p-4 border-b border-gray-600 text-center">
                Actions
              </th>

            </tr>

          </thead>

          <tbody className="divide-y divide-gray-600">

            {filteredUsers.map((u) => (

              <tr
                key={u._id}
                className="hover:bg-gray-600 transition"
              >

                <td className="p-4">

                  <div className="font-medium text-white">
                    {u.name}
                  </div>

                  <div className="text-xs text-gray-400">
                    {u.email}
                  </div>

                </td>

                <td className="p-4 text-sm">

                  {u.physicalData?.age
                    ? `${u.physicalData.age} yrs`
                    : 'N/A'}

                  /

                  {u.physicalData?.weight
                    ? ` ${u.physicalData.weight} kg`
                    : ' N/A'}

                </td>

                <td className="p-4 text-sm">

                  <span className="capitalize px-2 py-1 bg-gray-800 rounded text-brand-400 border border-brand-900">

                    {u.physicalData?.goal ||
                      "Not Set"}

                  </span>

                </td>

                <td className="p-4">

                  <span
                    className={`px-2 py-1 rounded text-[10px] font-bold uppercase ${
                      u.isAdmin
                        ? 'bg-brand-900 text-brand-200'
                        : 'bg-sky-900 text-sky-200'
                    }`}
                  >

                    {u.isAdmin
                      ? 'Admin'
                      : 'User'}

                  </span>

                </td>

                <td className="p-4 text-center">

                  <button
                    onClick={() =>
                      handleDelete(u._id, u.name ?? u.email ?? "this user")
                    }
                    className="text-red-400 hover:text-red-600 hover:bg-red-900/20 px-3 py-1 rounded transition-colors text-sm font-medium"
                  >
                    Delete
                  </button>

                </td>

              </tr>

            ))}

          </tbody>

        </table>

        {filteredUsers.length === 0 && (

          <div className="p-10 text-center text-gray-400">

            No users found matching filters.

          </div>

        )}

      </div>

    </div>
  );
};

export default UserManagement;
