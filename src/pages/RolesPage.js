import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  Chip,
  Checkbox,
  FormGroup,
  FormControlLabel,
  FormLabel,
  Switch,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemSecondaryAction,
  Divider,
  Collapse,
  IconButton,
  Tooltip,
  CircularProgress,
  useTheme,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
} from '@mui/icons-material';
import { DataGrid } from '@mui/x-data-grid';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { roleApi, entitlementApi } from '../services/api';

// Group a flat entitlement list by module
const groupByModule = (entitlements) => {
  const groups = {};
  (entitlements || []).forEach((ent) => {
    const key = ent.module || 'OTHER';
    if (!groups[key]) groups[key] = [];
    groups[key].push(ent);
  });
  return Object.entries(groups)
    .map(([module, items]) => ({ module, items }))
    .sort((a, b) => a.module.localeCompare(b.module));
};

export const RolesPage = () => {
  const theme = useTheme();
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [roles, setRoles] = useState([]);
  const [entitlements, setEntitlements] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [paginationModel, setPaginationModel] = useState({ pageSize: 10, page: 0 });
  const [totalRows, setTotalRows] = useState(0);

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState(null); // role object or null (new)
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [active, setActive] = useState(true);
  const [selectedCodes, setSelectedCodes] = useState([]);
  const [expandedModules, setExpandedModules] = useState({});

  const canManage = hasEntitlement('ROLE_MANAGE');

  const loadRoles = useCallback(async () => {
    try {
      setLoading(true);
      const response = await roleApi.getAll(paginationModel.page, paginationModel.pageSize);
      const data = response.data.data;
      setRoles(data.content || []);
      setTotalRows(data.totalElements || 0);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to load roles', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [paginationModel.page, paginationModel.pageSize, enqueueSnackbar]);

  const loadEntitlements = useCallback(async () => {
    try {
      const response = await entitlementApi.getAll();
      setEntitlements(response.data.data || []);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to load entitlements', { variant: 'error' });
    }
  }, [enqueueSnackbar]);

  useEffect(() => {
    loadRoles();
    loadEntitlements();
  }, [loadRoles, loadEntitlements]);

  const moduleGroups = useMemo(() => groupByModule(entitlements), [entitlements]);

  const openCreateDialog = () => {
    setEditingRole(null);
    setName('');
    setDescription('');
    setActive(true);
    setSelectedCodes([]);
    setExpandedModules({});
    setDialogOpen(true);
  };

  const openEditDialog = (role) => {
    setEditingRole(role);
    setName(role.name);
    setDescription(role.description || '');
    setActive(role.active);
    setSelectedCodes((role.entitlements || []).map((e) => e.code));
    // Expand every module that has at least one selected entitlement
    const groups = groupByModule(role.entitlements);
    const init = {};
    groups.forEach((g) => {
      init[g.module] = true;
    });
    setExpandedModules(init);
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingRole(null);
  };

  const toggleCode = (code) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const toggleModule = (module) => {
    const codes = (moduleGroups.find((g) => g.module === module)?.items || []).map((e) => e.code);
    const allSelected = codes.every((c) => selectedCodes.includes(c));
    setSelectedCodes((prev) =>
      allSelected ? prev.filter((c) => !codes.includes(c)) : Array.from(new Set([...prev, ...codes]))
    );
  };

  const handleSave = async () => {
    if (!name.trim()) {
      enqueueSnackbar('Role name is required', { variant: 'error' });
      return;
    }
    try {
      setSaving(true);
      if (editingRole) {
        await roleApi.update(editingRole.id, {
          description: description || null,
          active,
          entitlementCodes: selectedCodes,
        });
        enqueueSnackbar(`Role ${name} updated`, { variant: 'success' });
      } else {
        await roleApi.create({
          name: name.trim(),
          description: description || null,
          entitlementCodes: selectedCodes,
        });
        enqueueSnackbar(`Role ${name.trim()} created`, { variant: 'success' });
      }
      closeDialog();
      await loadRoles();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to save role', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (role) => {
    try {
      await roleApi.update(role.id, { active: !role.active });
      enqueueSnackbar(`Role ${role.name} ${role.active ? 'deactivated' : 'activated'}`, { variant: 'success' });
      await loadRoles();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to update role status', { variant: 'error' });
    }
  };

  const columns = [
    { field: 'name', headerName: 'Role', flex: 1, minWidth: 180, sortable: true },
    { field: 'description', headerName: 'Description', flex: 1, minWidth: 220, sortable: false },
    {
      field: 'entitlementCount',
      headerName: 'Permissions',
      width: 120,
      valueGetter: (params) => (params.row.entitlements || []).length,
    },
    {
      field: 'active',
      headerName: 'Status',
      width: 130,
      renderCell: (params) => (
        <Chip
          label={params.value ? 'Active' : 'Inactive'}
          color={params.value ? 'success' : 'default'}
          size="small"
          onClick={() => handleToggleActive(params.row)}
          sx={{ cursor: canManage ? 'pointer' : 'default' }}
        />
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 100,
      sortable: false,
      renderCell: (params) => (
        <Tooltip title="Edit">
          <IconButton
            size="small"
            onClick={() => openEditDialog(params.row)}
            disabled={!canManage}
          >
            <EditIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, gap: 2 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
            Roles
          </Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
            Manage permission bundles — a role is a named set of entitlements
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={openCreateDialog}
          disabled={!canManage}
          sx={{ whiteSpace: 'nowrap' }}
        >
          Add Role
        </Button>
      </Box>

      <Paper sx={{ borderRadius: 2, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}>
        <Box sx={{ height: 480 }}>
          <DataGrid
            rows={roles}
            columns={columns}
            loading={loading}
            paginationMode="server"
            paginationModel={paginationModel}
            onPaginationModelChange={setPaginationModel}
            rowCount={totalRows}
            pageSizeOptions={[10, 25, 50]}
            checkboxSelection
            disableRowSelectionOnClick
            autoHeight={false}
            sx={{ border: 'none' }}
          />
        </Box>
      </Paper>

      {/* Create / Edit dialog */}
      <Dialog open={dialogOpen} onClose={closeDialog} fullWidth maxWidth="md">
        <DialogTitle>{editingRole ? `Edit Role: ${editingRole.name}` : 'Add Role'}</DialogTitle>
        <DialogContent dividers>
          <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
            <TextField
              label="Role name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!!editingRole}
              fullWidth
              size="small"
              placeholder="e.g. WAREHOUSE_SUPERVISOR"
            />
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
                Active
              </Typography>
              <Switch
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                color="primary"
              />
            </Box>
          </Box>
          <TextField
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            fullWidth
            size="small"
            placeholder="What does this role do?"
            sx={{ mb: 2 }}
          />

          <FormLabel sx={{ fontWeight: 600 }}>
            Permissions ({selectedCodes.length} of {entitlements.length} selected)
          </FormLabel>
          <Divider sx={{ my: 1 }} />

          {moduleGroups.length === 0 ? (
            <CircularProgress sx={{ display: 'block', margin: '20px auto' }} size={24} />
          ) : (
            <List dense sx={{ maxHeight: 320, overflowY: 'auto' }}>
              {moduleGroups.map((group) => {
                const codes = group.items.map((e) => e.code);
                const allSelected = codes.length > 0 && codes.every((c) => selectedCodes.includes(c));
                const someSelected = codes.some((c) => selectedCodes.includes(c));
                const expanded = expandedModules[group.module] !== false;
                return (
                  <Box key={group.module}>
                    <ListItem
                      dense
                      disablePadding
                      sx={{ bgcolor: theme.palette.action.hover, borderRadius: 1, py: 0.5 }}
                    >
                      <ListItemIcon sx={{ minWidth: 40 }}>
                        <Checkbox
                          size="small"
                          checked={allSelected}
                          indeterminate={someSelected && !allSelected}
                          onChange={() => toggleModule(group.module)}
                        />
                      </ListItemIcon>
                      <ListItemText
                        primary={group.module}
                        primaryTypographyProps={{ fontWeight: 600 }}
                      />
                      <ListItemSecondaryAction>
                        <IconButton
                          edge="end"
                          size="small"
                          onClick={() =>
                            setExpandedModules((prev) => ({ ...prev, [group.module]: !expanded }))
                          }
                        >
                          {expanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
                        </IconButton>
                      </ListItemSecondaryAction>
                    </ListItem>
                    <Collapse in={expanded}>
                      <FormGroup>
                        {group.items.map((ent) => (
                          <FormControlLabel
                            key={ent.code}
                            value={ent.code}
                            checked={selectedCodes.includes(ent.code)}
                            onChange={() => toggleCode(ent.code)}
                            control={
                              <Checkbox
                                size="small"
                                sx={{ p: 0.5, '& .MuiSvgIcon-root': { fontSize: 18 } }}
                              />
                            }
                            label={
                              <Typography variant="body2" sx={{ ml: 0 }}>
                                <b>{ent.code}</b>
                                {ent.description ? ` — ${ent.description}` : ''}
                              </Typography>
                            }
                          />
                        ))}
                      </FormGroup>
                    </Collapse>
                  </Box>
                );
              })}
            </List>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSave}
            disabled={saving || !name.trim()}
          >
            {saving ? 'Saving...' : editingRole ? 'Save Changes' : 'Create Role'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default RolesPage;
