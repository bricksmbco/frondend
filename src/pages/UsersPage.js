import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Container,
  Paper,
  Typography,
  IconButton,
  Tooltip,
  Chip,
  Checkbox,
  FormControlLabel,
  FormGroup,
  Autocomplete,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import {
  Add as AddIcon,
  Person as PersonIcon,
} from '@mui/icons-material';
import { DataGrid } from '@mui/x-data-grid';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { userApi, roleApi, employeeApi } from '../services/api';

export const UsersPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [paginationModel, setPaginationModel] = useState({ pageSize: 10, page: 0 });
  const [totalRows, setTotalRows] = useState(0);

  // Create-user dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newEmployee, setNewEmployee] = useState(null);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRoleNames, setNewRoleNames] = useState([]);

  // Manage-roles dialog
  const [roleDialogUser, setRoleDialogUser] = useState(null);
  const [roleDialogSelection, setRoleDialogSelection] = useState([]);

  const canCreateUser = hasEntitlement('USER_CREATE');
  const canManageRoles = hasEntitlement('ROLE_MANAGE');
  const canUpdateUser = hasEntitlement('USER_UPDATE');

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      const response = await userApi.getAll(paginationModel.page, paginationModel.pageSize);
      const data = response.data.data;
      setUsers(data.content || []);
      setTotalRows(data.totalElements || 0);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to load users', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [paginationModel.page, paginationModel.pageSize, enqueueSnackbar]);

  const loadRoles = useCallback(async () => {
    try {
      const response = await roleApi.getAll();
      setRoles(response.data.data || []);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to load roles', { variant: 'error' });
    }
  }, [enqueueSnackbar]);

  const loadEmployees = useCallback(async () => {
    try {
      const response = await employeeApi.getAll(0, 200, '');
      const data = response.data.data;
      setEmployees(data.content || []);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to load employees', { variant: 'error' });
    }
  }, [enqueueSnackbar]);

  useEffect(() => {
    loadUsers();
    loadRoles();
    loadEmployees();
  }, [loadUsers, loadRoles, loadEmployees]);

  const openCreate = () => {
    setNewEmployee(null);
    setNewUsername('');
    setNewPassword('');
    setNewRoleNames([]);
    setCreateOpen(true);
  };

  const closeCreate = () => {
    setCreateOpen(false);
    setNewEmployee(null);
    setNewUsername('');
    setNewPassword('');
    setNewRoleNames([]);
  };

  const handleCreate = async () => {
    if (!newEmployee) {
      enqueueSnackbar('Select an employee first', { variant: 'error' });
      return;
    }
    if (!newUsername.trim()) {
      enqueueSnackbar('Username is required', { variant: 'error' });
      return;
    }
    if (newPassword.length < 6) {
      enqueueSnackbar('Password must be at least 6 characters', { variant: 'error' });
      return;
    }
    try {
      setSaving(true);
      await userApi.create({
        employeeId: newEmployee.id,
        username: newUsername.trim(),
        password: newPassword,
        roleNames: newRoleNames,
      });
      enqueueSnackbar(`User ${newUsername.trim()} created`, { variant: 'success' });
      closeCreate();
      await loadUsers();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to create user', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const openRoleDialog = (user) => {
    setRoleDialogUser(user);
    setRoleDialogSelection(user.roles || []);
  };

  const closeRoleDialog = () => {
    setRoleDialogUser(null);
    setRoleDialogSelection([]);
  };

  const handleSaveRoles = async () => {
    // assignRoles REPLACES the set on the backend — send the complete selection
    try {
      setSaving(true);
      await userApi.assignRoles(roleDialogUser.id, roleDialogSelection);
      enqueueSnackbar('Roles updated', { variant: 'success' });
      closeRoleDialog();
      await loadUsers();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to update roles', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (userRow) => {
    try {
      setSaving(true);
      if (userRow.enabled) {
        await userApi.disable(userRow.id);
        enqueueSnackbar(`User ${userRow.username} disabled`, { variant: 'success' });
      } else {
        await userApi.enable(userRow.id);
        enqueueSnackbar(`User ${userRow.username} enabled`, { variant: 'success' });
      }
      await loadUsers();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to update user status', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { field: 'username', headerName: 'Username', flex: 1, minWidth: 150, sortable: true },
    {
      field: 'employeeFullName',
      headerName: 'Employee',
      flex: 1,
      minWidth: 180,
      valueGetter: (params) => params.row.employeeFullName || (params.row.employeeCode ? `(${params.row.employeeCode})` : '-'),
    },
    {
      field: 'roles',
      headerName: 'Roles',
      flex: 1,
      minWidth: 200,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
          {(params.row.roles || []).map((r) => (
            <Chip key={r} label={r} size="small" variant="outlined" />
          ))}
          {(params.row.roles || []).length === 0 && <Typography variant="body2" color="text.secondary">None</Typography>}
        </Box>
      ),
    },
    {
      field: 'enabled',
      headerName: 'Status',
      width: 130,
      renderCell: (params) => (
        <Chip
          label={params.value ? 'Enabled' : 'Disabled'}
          color={params.value ? 'success' : 'default'}
          size="small"
          onClick={() => handleToggleStatus(params.row)}
          sx={{ cursor: canUpdateUser ? 'pointer' : 'default' }}
        />
      ),
    },
    {
      field: 'lastLoginAt',
      headerName: 'Last Login',
      width: 160,
      valueGetter: (params) => (params.value ? new Date(params.value).toLocaleString() : 'Never'),
      renderCell: (params) => (params.row.lastLoginAt ? new Date(params.row.lastLoginAt).toLocaleString() : <Typography variant="body2" color="text.secondary">Never</Typography>),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 90,
      sortable: false,
      renderCell: (params) => (
        <Tooltip title="Manage roles">
          <IconButton
            size="small"
            onClick={() => openRoleDialog(params.row)}
            disabled={!canManageRoles}
          >
            <PersonIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  const availableEmployees = employees.filter((emp) => emp.active && !emp.hasUserAccount);

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, gap: 2, flexDirection: isMobile ? 'column' : 'row' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
            Users
          </Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
            Create logins for employees and manage their roles
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={openCreate}
          disabled={!canCreateUser}
          sx={{ whiteSpace: 'nowrap' }}
        >
          Add User
        </Button>
      </Box>

      <Paper sx={{ borderRadius: 2, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}>
        <Box sx={{ height: 480 }}>
          <DataGrid
            rows={users}
            columns={columns}
            loading={loading}
            paginationMode="server"
            paginationModel={paginationModel}
            onPaginationModelChange={setPaginationModel}
            rowCount={totalRows}
            pageSizeOptions={[10, 25, 50]}
            disableRowSelectionOnClick
            sx={{ border: 'none' }}
          />
        </Box>
      </Paper>

      {/* Create user dialog */}
      <Dialog open={createOpen} onClose={closeCreate} fullWidth maxWidth="sm">
        <DialogTitle>Add User Account</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            A user login is tied to an existing employee. Pick the employee, choose a username and password, and attach roles.
          </Typography>

          <Autocomplete
            options={availableEmployees}
            getOptionLabel={(emp) => emp.fullName || `${emp.firstName} ${emp.lastName} (${emp.employeeCode})`}
            isOptionEqualToValue={(o, v) => o.id === v.id}
            value={newEmployee}
            onChange={(e, value) => {
              setNewEmployee(value);
              if (value) setNewUsername((prev) => prev || value.username || '');
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Employee"
                size="small"
                required
                error={!newEmployee}
              />
            )}
            sx={{ mb: 2 }}
            filterOptions={(options) => options}
          />

          <TextField
            label="Username"
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            fullWidth
            size="small"
            required
            placeholder="e.g. ram"
            inputProps={{ style: { textTransform: 'lowercase' } }}
            sx={{ mb: 2 }}
          />

          <TextField
            label="Password"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            fullWidth
            size="small"
            required
            helperText="Minimum 6 characters. Share this with the employee — they can change it after login."
            sx={{ mb: 2 }}
          />

          <FormControlLabel
            control={<Typography variant="body2" sx={{ color: theme.palette.text.secondary, mt: 1 }}>Roles</Typography>}
            sx={{ width: '100%' }}
          />
          <FormGroup sx={{ columnCount: 2, columnGap: 2 }}>
            {roles.map((role) => (
              <FormControlLabel
                key={role.id}
                control={
                  <Checkbox
                    size="small"
                    checked={newRoleNames.includes(role.name)}
                    onChange={(e) =>
                      setNewRoleNames((prev) =>
                        e.target.checked ? [...prev, role.name] : prev.filter((n) => n !== role.name)
                      )
                    }
                  />
                }
                label={
                  <Typography variant="body2">
                    {role.name}
                    {!role.active && <Typography variant="caption" color="text.secondary"> (inactive)</Typography>}
                  </Typography>
                }
              />
            ))}
            {roles.length === 0 && (
              <Typography variant="body2" color="warning" sx={{ gridColumn: 'span 2' }}>
                No roles yet — create one on the Roles page first.
              </Typography>
            )}
          </FormGroup>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeCreate}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate} disabled={saving}>
            {saving ? 'Creating...' : 'Create User'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Manage roles dialog */}
      <Dialog open={!!roleDialogUser} onClose={closeRoleDialog} fullWidth maxWidth="sm">
        <DialogTitle>
          Roles for {roleDialogUser?.username || ''}
        </DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Selecting a different set here <b>replaces</b> the user's current roles. Untick a role to remove it.
          </Typography>
          <FormGroup>
            {roles.map((role) => (
              <FormControlLabel
                key={role.id}
                control={
                  <Checkbox
                    size="small"
                    checked={roleDialogSelection.includes(role.name)}
                    onChange={(e) =>
                      setRoleDialogSelection((prev) =>
                        e.target.checked ? [...prev, role.name] : prev.filter((n) => n !== role.name)
                      )
                    }
                  />
                }
                label={role.name}
              />
            ))}
          </FormGroup>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeRoleDialog}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveRoles} disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default UsersPage;
