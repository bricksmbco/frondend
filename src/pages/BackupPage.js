import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Container,
  Paper,
  Typography,
  useTheme,
  useMediaQuery,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  CircularProgress,
  Alert,
  Stack,
  IconButton,
  Chip,
  Tooltip,
} from '@mui/material';
import {
  GetApp as DownloadIcon,
  RestartAlt as RestoreIcon,
  Refresh as RefreshIcon,
  Backup as BackupIcon,
  Security as SecurityIcon,
} from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { backupApi } from '../services/api';

export const BackupPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [restoreFilename, setRestoreFilename] = useState('');

  const canAccess = hasEntitlement('DB_BACKUP');

  const loadBackups = useCallback(async () => {
    try {
      setLoading(true);
      const response = await backupApi.list();
      setBackups(response.data.data || []);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to load backups', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [enqueueSnackbar]);

  useEffect(() => {
    if (canAccess) {
      loadBackups();
    }
  }, [canAccess, loadBackups]);

  const handleCreateBackup = async () => {
    try {
      setLoading(true);
      await backupApi.backup();
      enqueueSnackbar('Database backup created successfully', { variant: 'success' });
      await loadBackups();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to create backup', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (filename) => {
    try {
      const response = await backupApi.download(filename);
      if (response.status !== 200 || !response.data || response.data.length === 0) {
        enqueueSnackbar('Backup file not found', { variant: 'warning' });
        return;
      }
      const blob = new Blob([response.data], { type: 'application/octet-stream' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      if (error.response?.status === 404) {
        enqueueSnackbar('Backup file not found. Create a backup first.', { variant: 'warning' });
      } else {
        enqueueSnackbar(error.response?.data?.message || 'Failed to download backup', { variant: 'error' });
      }
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setRestoreFilename(file.name);
    }
  };

  // const handleOpenRestore = (filename) => {
//   setRestoreFilename(filename);
//   setConfirmDialogOpen(true);
// };

  const handleConfirmRestore = async () => {
    try {
      setUploading(true);
      await backupApi.restore(selectedFile || restoreFilename);
      enqueueSnackbar('Database restored successfully', { variant: 'success' });
      setConfirmDialogOpen(false);
      setSelectedFile(null);
      setRestoreFilename('');
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to restore database', { variant: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const handleCloseRestore = () => {
    setConfirmDialogOpen(false);
    setSelectedFile(null);
    setRestoreFilename('');
  };

  if (!canAccess) {
    return (
      <Container maxWidth="lg" sx={{ py: 3 }}>
        <Alert severity="warning">You do not have permission to access this page.</Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, gap: 2, flexDirection: isMobile ? 'column' : 'row' }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <BackupIcon sx={{ fontSize: '2rem', color: theme.palette.primary.main }} />
            <Typography variant="h4" sx={{ fontWeight: 700, mb: 0 }}>
              Database Backup & Restore
            </Typography>
          </Box>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
            Admin-only: Create backups and restore from SQL files
          </Typography>
        </Box>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={loadBackups}
            disabled={loading}
            sx={{ whiteSpace: 'nowrap' }}
          >
            Refresh
          </Button>
          <Button
            variant="contained"
            startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <BackupIcon fontSize="small" />}
            onClick={handleCreateBackup}
            disabled={loading}
            sx={{ whiteSpace: 'nowrap' }}
          >
            Create Backup
          </Button>
        </Stack>
      </Box>

      {/* Info Alert */}
      <Paper sx={{ mb: 3, p: 2, bgcolor: theme.palette.info.light + '15', borderRadius: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
          <SecurityIcon sx={{ fontSize: '1.2rem', color: theme.palette.info.main, mt: 0.2 }} />
          <Typography variant="body2" sx={{ color: theme.palette.info.dark }}>
            <strong>Backup includes:</strong> Full schema (CREATE TABLE IF NOT EXISTS), all indexes, sequence values, and all data rows.
            Restore is transactional — it either succeeds completely or rolls back on any error.
            Works on both empty and existing databases.
          </Typography>
        </Box>
      </Paper>

      {/* Backups Table */}
      <Paper sx={{ width: '100%', overflow: 'hidden', borderRadius: 2 }}>
        <TableContainer sx={{ maxHeight: 400 }}>
          <Table stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell>Filename</TableCell>
                <TableCell>Size</TableCell>
                <TableCell>Modified</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading && backups.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    <Box sx={{ py: 3, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
                      <CircularProgress size={24} />
                      Loading...
                    </Box>
                  </TableCell>
                </TableRow>
              ) : backups.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
                      No backups found. Click "Create Backup" to generate your first backup.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                backups.map((backup) => (
                  <TableRow key={backup.filename} hover>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{backup.filename}</TableCell>
                    <TableCell>{backup.size}</TableCell>
                    <TableCell>{new Date(backup.modified).toLocaleString()}</TableCell>
                    <TableCell align="right">
                      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                        <Tooltip title="Download">
                          <IconButton
                            size="small"
                            onClick={() => handleDownload(backup.filename)}
                            color="primary"
                          >
                            <DownloadIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Restore from this backup">
                          <IconButton
                            size="small"
                            onClick={() => {
                              setRestoreFilename(backup.filename);
                              setConfirmDialogOpen(true);
                            }}
                            color="error"
                          >
                            <RestoreIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Restore Dialog */}
      <Dialog open={confirmDialogOpen} onClose={handleCloseRestore} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, color: 'error.main' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <RestoreIcon sx={{ color: 'error.main' }} />
            Restore Database
          </Box>
        </DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2 }}>
            This will replace all current data with the selected backup. This action cannot be undone.
          </Alert>
          <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>
            {selectedFile ? `Uploading: ${selectedFile.name}` : `Restore from: ${restoreFilename}`}
          </Typography>
          {!selectedFile && (
            <Box sx={{ mt: 2 }}>
              <Typography variant="body2" sx={{ mb: 1 }}>Or upload a SQL file:</Typography>
              <input
                type="file"
                accept=".sql"
                onChange={handleFileSelect}
                style={{ width: '100%' }}
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={handleCloseRestore} color="inherit">Cancel</Button>
          <Button
            onClick={handleConfirmRestore}
            color="error"
            variant="contained"
            disabled={uploading || (!selectedFile && !restoreFilename)}
            startIcon={uploading ? <CircularProgress size={16} color="inherit" /> : <RestoreIcon />}
          >
            {uploading ? 'Restoring...' : 'Restore Now'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default BackupPage;
