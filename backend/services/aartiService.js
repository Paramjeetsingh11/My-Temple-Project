const AartiModel = require('../models/aartiModel');
const AssignmentModel = require('../models/assignmentModel');
const ApprovalWorkflowService = require('./approvalWorkflowService');

class AartiService {
  static async getAllAartis() {
    return await AartiModel.getAll();
  }

  static async getAartiById(id, includeDeleted = false) {
    return await AartiModel.getById(id, includeDeleted);
  }

  static async getAartisByTemple(templeId) {
    return await AartiModel.getByTemple(templeId);
  }

  static async addAarti(userId, role, data) {
    const { temple_id, aarti_name, start_time, end_time, description } = data;

    // RBAC and Workflow Logic
    if (role === 'admin') {
      // Super Admin: Direct Add
      return await AartiModel.create({ ...data, created_by: userId });
    }

    if (role === 'trustee') {
      const isAssigned = await AssignmentModel.isTrusteeAssigned(userId, temple_id);
      if (isAssigned) {
        // Assigned Trustee: Direct Add
        return await AartiModel.create({ ...data, created_by: userId });
      } else {
        throw new Error('Unauthorized: You are not assigned to this temple.');
      }
    }

    if (role === 'operator') {
      // Operator: Always Workflow
      const payload = {
        aarti_name,
        start_time,
        end_time,
        description,
        temple_id,
        operation: 'ADD'
      };
      return await ApprovalWorkflowService.submitRequest(userId, {
        request_type: 'AARTI_ADD',
        temple_id,
        payload_json: payload
      });
    }

    throw new Error('Unauthorized role');
  }

  static async updateAarti(userId, role, id, data) {
    const aarti = await AartiModel.getById(id);
    if (!aarti) throw new Error('Aarti not found');

    const temple_id = aarti.temple_id;

    if (role === 'admin') {
      return await AartiModel.update(id, { ...data, updated_by: userId });
    }

    if (role === 'trustee') {
      const isAssigned = await AssignmentModel.isTrusteeAssigned(userId, temple_id);
      if (isAssigned) {
        return await AartiModel.update(id, { ...data, updated_by: userId });
      } else {
        throw new Error('Unauthorized: You are not assigned to this temple.');
      }
    }

    if (role === 'operator') {
      const payload = {
        ...data,
        aarti_id: id,
        temple_id,
        operation: 'EDIT'
      };
      return await ApprovalWorkflowService.submitRequest(userId, {
        request_type: 'AARTI_EDIT',
        temple_id,
        payload_json: payload
      });
    }

    throw new Error('Unauthorized role');
  }

  static async deleteAarti(userId, role, id) {
    const aarti = await AartiModel.getById(id);
    if (!aarti) throw new Error('Aarti not found');

    const temple_id = aarti.temple_id;

    if (role === 'admin') {
      return await AartiModel.softDelete(id, userId);
    }

    if (role === 'trustee') {
      const isAssigned = await AssignmentModel.isTrusteeAssigned(userId, temple_id);
      if (isAssigned) {
        return await AartiModel.softDelete(id, userId);
      } else {
        throw new Error('Unauthorized: You are not assigned to this temple.');
      }
    }

    if (role === 'operator') {
      const payload = {
        aarti_id: id,
        aarti_name: aarti.aarti_name,
        temple_id,
        operation: 'DELETE'
      };
      return await ApprovalWorkflowService.submitRequest(userId, {
        request_type: 'AARTI_DELETE',
        temple_id,
        payload_json: payload
      });
    }

    throw new Error('Unauthorized role');
  }
}

module.exports = AartiService;
