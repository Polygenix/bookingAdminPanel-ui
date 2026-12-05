import { useCallback, useEffect, useRef, useState } from 'react';
import { api, extractList } from '../api.js';
import DataTable from '../components/DataTable.jsx';
import FormFields, { initialValues } from '../components/FormFields.jsx';
import Icon from '../components/Icons.jsx';
import Modal from '../components/Modal.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { useToast } from '../components/Toast.jsx';

const PAGE_SIZE = 10;

const riderFields = [
  { name: 'name', label: 'Name', required: true },
  { name: 'email', label: 'Email', type: 'email', required: true },
  { name: 'phone', label: 'Phone', required: true },
  { name: 'password', label: 'Password', type: 'password', required: true, minLength: 8 },
  { name: 'vehicleType', label: 'Vehicle Type', type: 'select', options: ['bike', 'auto', 'car'], required: true },
  { name: 'licenseNumber', label: 'License Number', required: true },
];

const riderEditFields = [
  { name: 'name', label: 'Name', required: true },
  { name: 'email', label: 'Email', type: 'email', required: true },
  { name: 'phone', label: 'Phone', required: true },
  { name: 'vehicleType', label: 'Vehicle Type', type: 'select', options: ['bike', 'auto', 'car'], required: true },
  { name: 'licenseNumber', label: 'License Number', required: true },
  { name: 'status', label: 'Status', type: 'select', options: ['active', 'inactive', 'suspended'] },
];

const isRiderActive = (rider) => {
  const value = rider.status ?? rider.isActive ?? rider.is_active ?? rider.active;
  return (
    value === 'active' ||
    value === true ||
    value === 1 ||
    (typeof value === 'string' && ['true', '1', 'active'].includes(value.trim().toLowerCase()))
  );
};

function getPagination(response) {
  const data = response?.data;
  return response?.pagination ?? response?.meta ?? (data && !Array.isArray(data) ? data.pagination ?? data.meta : undefined);
}

export default function Riders() {
  const toast = useToast();
  const [riders, setRiders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const [editingRider, setEditingRider] = useState(null);
  const [values, setValues] = useState({});
  const [saving, setSaving] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState({});
  const requestId = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const loadRiders = useCallback(async () => {
    const currentRequest = ++requestId.current;
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
    if (search) params.set('search', search);

    setLoading(true);
    setError(false);
    try {
      const response = await api.get(`/api/riders?${params.toString()}`);
      if (currentRequest !== requestId.current) return;
      setRiders(extractList(response));
      setPagination(getPagination(response) || null);
    } catch (e) {
      if (currentRequest !== requestId.current) return;
      setRiders([]);
      setPagination(null);
      setError(true);
      toast(e.message, 'error');
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [page, search, toast]);

  useEffect(() => {
    loadRiders();
    return () => {
      requestId.current += 1;
    };
  }, [loadRiders]);

  const total = Number(
    pagination?.totalRiders ?? pagination?.totalCount ?? pagination?.total ?? pagination?.count
  );
  const totalPagesValue = Number(pagination?.totalPages ?? pagination?.pages);
  const totalPages = Number.isFinite(totalPagesValue) && totalPagesValue > 0
    ? totalPagesValue
    : Number.isFinite(total) && total >= 0
      ? Math.max(1, Math.ceil(total / PAGE_SIZE))
      : riders.length === PAGE_SIZE
        ? page + 1
        : page;

  const openCreate = () => {
    setIsCreating(true);
    setValues(initialValues(riderFields, {}));
  };

  const openEdit = (rider) => {
    setEditingRider(rider);
    setValues(initialValues(riderEditFields, rider));
  };

  const closeForm = () => {
    setIsCreating(false);
    setEditingRider(null);
    setValues({});
  };

  const createRider = async (event) => {
    event?.preventDefault();

    setSaving(true);
    try {
      await api.post(`/api/riders/create`, {
        name: values.name,
        email: values.email,
        phone: values.phone,
        password: values.password,
        vehicleType: values.vehicleType,
        licenseNumber: values.licenseNumber,
      });
      toast('Rider created successfully');
      closeForm();
      setPage(1);
      loadRiders();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const saveRider = async (event) => {
    event?.preventDefault();
    const riderId = editingRider?._id ?? editingRider?.id ?? editingRider?.riderId;
    if (!riderId) {
      toast('Unable to update rider: rider ID is missing', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: values.name,
        email: values.email,
        phone: values.phone,
        vehicleType: values.vehicleType,
        licenseNumber: values.licenseNumber,
      };
      if (values.status) payload.status = values.status;

      await api.put(`/api/riders/${encodeURIComponent(riderId)}`, payload);
      toast('Rider updated successfully');
      closeForm();
      loadRiders();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const deleteRider = async (rider) => {
    const riderId = rider?._id ?? rider?.id ?? rider?.riderId;
    if (!riderId) {
      toast('Unable to delete rider: rider ID is missing', 'error');
      return;
    }

    if (!confirm('Are you sure you want to delete this rider?')) return;

    const key = String(riderId);
    setUpdatingStatus((current) => ({ ...current, [key]: true }));
    try {
      await api.del(`/api/riders/${encodeURIComponent(riderId)}`);
      setRiders((current) => current.filter((item) => {
        const itemId = item?._id ?? item?.id ?? item?.riderId;
        return String(itemId) !== key;
      }));
      toast('Rider deleted successfully');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setUpdatingStatus((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
  };

  const toggleRiderStatus = async (rider) => {
    const riderId = rider?._id ?? rider?.id ?? rider?.riderId;
    if (!riderId) {
      toast('Unable to update rider status: rider ID is missing', 'error');
      return;
    }

    const newStatus = isRiderActive(rider) ? 'inactive' : 'active';
    const key = String(riderId);
    setUpdatingStatus((current) => ({ ...current, [key]: true }));
    try {
      await api.patch(`/api/riders/${encodeURIComponent(riderId)}/status`, { status: newStatus });
      setRiders((current) =>
        current.map((item) => {
          const itemId = item?._id ?? item?.id ?? item?.riderId;
          return String(itemId) === key ? { ...item, status: newStatus } : item;
        })
      );
      toast(`Rider ${newStatus === 'active' ? 'activated' : 'deactivated'} successfully`);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setUpdatingStatus((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
  };

  const toggleRiderVerification = async (rider) => {
    const riderId = rider?._id ?? rider?.id ?? rider?.riderId;
    if (!riderId) {
      toast('Unable to update rider verification: rider ID is missing', 'error');
      return;
    }

    const key = String(riderId);
    setUpdatingStatus((current) => ({ ...current, [key]: true }));
    try {
      if (rider.isVerified) {
        await api.put(`/api/riders/${encodeURIComponent(riderId)}`, { isVerified: false });
        setRiders((current) =>
          current.map((item) => {
            const itemId = item?._id ?? item?.id ?? item?.riderId;
            return String(itemId) === key ? { ...item, isVerified: false } : item;
          })
        );
        toast('Rider unverified successfully');
      } else {
        await api.patch(`/api/riders/${encodeURIComponent(riderId)}/verify`);
        setRiders((current) =>
          current.map((item) => {
            const itemId = item?._id ?? item?.id ?? item?.riderId;
            return String(itemId) === key ? { ...item, isVerified: true } : item;
          })
        );
        toast('Rider verified successfully');
      }
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setUpdatingStatus((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
  };

  const columns = [
    { key: 'name', label: 'Name' },
    { key: 'email', label: 'Email' },
    { key: 'phone', label: 'Phone' },
    { key: 'vehicleType', label: 'Vehicle Type' },
    { key: 'licenseNumber', label: 'License' },
    { key: 'status', label: 'Status' },
    {
      key: 'isVerified',
      label: 'Verified',
      render: (r) => (
        <label className="toggle-switch">
          <input
            type="checkbox"
            checked={r.isVerified}
            onChange={() => toggleRiderVerification(r)}
            disabled={!!updatingStatus[String(r._id ?? r.id ?? r.riderId)]}
          />
          <span className="toggle-slider"></span>
          <span className="toggle-label">
            {updatingStatus[String(r._id ?? r.id ?? r.riderId)]
              ? 'Updating…'
              : r.isVerified
                ? 'Yes'
                : 'No'}
          </span>
        </label>
      )
    },
  ];

  return (
    <>
      <PageHeader
        title="Riders"
        subtitle="Manage delivery riders"
        actions={
          <>
            <button className="btn" onClick={openCreate}>
              <Icon name="plus" size={16} /> Create Rider
            </button>
            <button className="btn" onClick={loadRiders} disabled={loading}>
              <Icon name="refresh" size={16} /> Refresh
            </button>
          </>
        }
      />

      <div className="card">
        <div className="toolbar">
          <div className="search-box">
            <Icon name="search" size={16} />
            <input
              aria-label="Search riders"
              placeholder="Search by name, email, or phone…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <span className="muted small">
            {Number.isFinite(total) && total >= 0 ? `${total} riders` : `${riders.length} shown`}
          </span>
        </div>
        <DataTable
          rows={riders}
          columns={columns}
          loading={loading}
          empty={error ? 'Unable to load riders' : 'No riders to show'}
          actions={(rider) => (
            <>
              <button className="btn sm" onClick={() => openEdit(rider)}>
                <Icon name="edit" size={14} /> Edit
              </button>
              <button
                className={`btn sm ${isRiderActive(rider) ? 'danger' : ''}`}
                onClick={() => toggleRiderStatus(rider)}
                disabled={!!updatingStatus[String(rider._id ?? rider.id ?? rider.riderId)]}
              >
                {updatingStatus[String(rider._id ?? rider.id ?? rider.riderId)]
                  ? 'Updating…'
                  : isRiderActive(rider)
                    ? 'Deactivate'
                    : 'Activate'}
              </button>
              <button
                className="btn sm danger"
                onClick={() => deleteRider(rider)}
                disabled={!!updatingStatus[String(rider._id ?? rider.id ?? rider.riderId)]}
              >
                {updatingStatus[String(rider._id ?? rider.id ?? rider.riderId)]
                  ? 'Deleting…'
                  : 'Delete'}
              </button>
            </>
          )}
        />
        {!loading && riders.length > 0 && (
          <div className="pager">
            <span className="muted">
              {Number.isFinite(total) && total >= 0
                ? `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, total)} of ${total}`
                : `Page ${page}`}
            </span>
            <div className="pager-btns">
              <button
                className="icon-btn"
                disabled={page === 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                aria-label="Previous page"
              >
                <Icon name="left" />
              </button>
              <span className="pager-num">{page} / {totalPages}</span>
              <button
                className="icon-btn"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
                aria-label="Next page"
              >
                <Icon name="right" />
              </button>
            </div>
          </div>
        )}
      </div>

      {isCreating && (
        <Modal
          title="Create new rider"
          onClose={closeForm}
          footer={
            <>
              <button type="button" className="btn" onClick={closeForm}>
                Cancel
              </button>
              <button type="submit" form="rider-create-form" className="btn primary" disabled={saving}>
                {saving ? 'Creating…' : 'Create rider'}
              </button>
            </>
          }
        >
          <form id="rider-create-form" className="form" onSubmit={createRider}>
            <FormFields fields={riderFields} values={values} onChange={setValues} />
            <button type="submit" hidden />
          </form>
        </Modal>
      )}

      {editingRider && (
        <Modal
          title="Edit rider"
          onClose={closeForm}
          footer={
            <>
              <button type="button" className="btn" onClick={closeForm}>
                Cancel
              </button>
              <button type="submit" form="rider-edit-form" className="btn primary" disabled={saving}>
                {saving ? 'Saving…' : 'Save changes'}
              </button>
            </>
          }
        >
          <form id="rider-edit-form" className="form" onSubmit={saveRider}>
            <FormFields fields={riderEditFields} values={values} onChange={setValues} />
            <button type="submit" hidden />
          </form>
        </Modal>
      )}
    </>
  );
}
