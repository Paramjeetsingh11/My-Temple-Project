const ApprovalWorkflowModel = require('../models/approvalWorkflowModel');
const AssignmentModel = require('../models/assignmentModel');
const { STATUS, isValidTransition } = require('../utils/workflowTransitions');

class ApprovalWorkflowService {
  static async submitRequest(operatorId, data) {
    const { request_type, temple_id, payload_json } = data;
    
    // 1. Validation
    if (!request_type || !temple_id || !payload_json) {
      throw new Error('Missing required fields');
    }

    // 2. Verify Operator Assignment
    const isAssigned = await AssignmentModel.isOperatorAssigned(operatorId, temple_id);
    if (!isAssigned) {
      throw new Error('Unauthorized: You are not assigned to this temple.');
    }

    // 3. Lookup Assigned Trustee
    const assigned_trustee_id = await AssignmentModel.getTrusteeForTemple(temple_id);
    if (!assigned_trustee_id) {
      throw new Error('No trustee assigned to this temple. Please contact administrator.');
    }

    // 4. Create Request
    const requestId = await ApprovalWorkflowModel.createRequest({
      request_type,
      temple_id,
      submitted_by: operatorId,
      payload_json,
      assigned_trustee_id
    });

    await ApprovalWorkflowModel.logAction({
      request_id: requestId,
      action_by: operatorId,
      action: 'SUBMIT',
      new_status: STATUS.PENDING,
      remarks: 'Request submitted for review'
    });

    return requestId;
  }

  static async trusteeApprove(trusteeId, requestId, remarks) {
    const request = await ApprovalWorkflowModel.getRequestById(requestId);
    if (!request) throw new Error('Request not found');
    
    const nextStatus = STATUS.TRUSTEE_APPROVED;
    if (!isValidTransition(request.status, nextStatus)) {
      throw new Error(`Invalid status transition from ${request.status} to ${nextStatus}`);
    }

    await ApprovalWorkflowModel.updateStatus(requestId, {
      status: nextStatus,
      reviewed_by: trusteeId,
      remarks
    });

    await ApprovalWorkflowModel.logAction({
      request_id: requestId,
      action_by: trusteeId,
      action: 'TRUSTEE_APPROVE',
      previous_status: request.status,
      new_status: nextStatus,
      remarks
    });
  }

  static async trusteeReject(trusteeId, requestId, reason) {
    const request = await ApprovalWorkflowModel.getRequestById(requestId);
    if (!request) throw new Error('Request not found');

    const nextStatus = STATUS.REJECTED;
    if (!isValidTransition(request.status, nextStatus)) {
      throw new Error(`Invalid status transition from ${request.status} to ${nextStatus}`);
    }

    await ApprovalWorkflowModel.updateStatus(requestId, {
      status: nextStatus,
      reviewed_by: trusteeId,
      rejection_reason: reason
    });

    await ApprovalWorkflowModel.logAction({
      request_id: requestId,
      action_by: trusteeId,
      action: 'REJECT',
      previous_status: request.status,
      new_status: nextStatus,
      remarks: reason
    });
  }

  static async adminApprove(adminId, requestId, remarks) {
    const request = await ApprovalWorkflowModel.getRequestById(requestId);
    if (!request) throw new Error('Request not found');

    const nextStatus = STATUS.SUPER_ADMIN_APPROVED;
    if (!isValidTransition(request.status, nextStatus)) {
      throw new Error(`Invalid status transition from ${request.status} to ${nextStatus}. Request must be approved by a trustee first.`);
    }

    await ApprovalWorkflowModel.updateStatus(requestId, {
      status: nextStatus,
      approved_by: adminId,
      remarks
    });

    await ApprovalWorkflowModel.logAction({
      request_id: requestId,
      action_by: adminId,
      action: 'ADMIN_APPROVE',
      previous_status: request.status,
      new_status: nextStatus,
      remarks
    });
  }

  static async adminReject(adminId, requestId, reason) {
    const request = await ApprovalWorkflowModel.getRequestById(requestId);
    if (!request) throw new Error('Request not found');

    const nextStatus = STATUS.REJECTED;
    if (!isValidTransition(request.status, nextStatus)) {
      throw new Error(`Invalid status transition from ${request.status} to ${nextStatus}`);
    }

    await ApprovalWorkflowModel.updateStatus(requestId, {
      status: nextStatus,
      rejection_reason: reason
    });

    await ApprovalWorkflowModel.logAction({
      request_id: requestId,
      action_by: adminId,
      action: 'REJECT',
      previous_status: request.status,
      new_status: nextStatus,
      remarks: reason
    });
  }

  static async publish(adminId, requestId) {
    const request = await ApprovalWorkflowModel.getRequestById(requestId);
    if (!request) throw new Error('Request not found');

    const nextStatus = STATUS.PUBLISHED;
    if (!isValidTransition(request.status, nextStatus)) {
      throw new Error(`Invalid status transition from ${request.status} to ${nextStatus}. Request must be approved by admin first.`);
    }

    await ApprovalWorkflowModel.updateStatus(requestId, {
      status: nextStatus
    });

    // Apply changes to live data
    await this.applyApprovedChanges(request);

    await ApprovalWorkflowModel.logAction({
      request_id: requestId,
      action_by: adminId,
      action: 'PUBLISH',
      previous_status: request.status,
      new_status: nextStatus,
      remarks: 'Published to live system'
    });
  }

  static async applyApprovedChanges(request) {
    const { request_type, temple_id, payload_json } = request;
    const { db } = require('../config/db');
    const AartiModel = require('../models/aartiModel');

    try {
      if (request_type === 'AARTI_UPDATE' || request_type === 'TEMPLE_UPDATE' || request_type === 'EVENT_UPDATE') {
        // If the payload has a description, update the temple description
        if (payload_json.description) {
          await db.query(
            'UPDATE temples SET description = ? WHERE id = ?',
            [payload_json.description, temple_id]
          );
        }
      } else if (request_type === 'AARTI_ADD') {
        await AartiModel.create({
          temple_id: payload_json.temple_id,
          aarti_name: payload_json.aarti_name,
          start_time: payload_json.start_time,
          end_time: payload_json.end_time,
          description: payload_json.description,
          created_by: request.approved_by
        });
      } else if (request_type === 'AARTI_EDIT') {
        await AartiModel.update(payload_json.aarti_id, {
          aarti_name: payload_json.aarti_name,
          start_time: payload_json.start_time,
          end_time: payload_json.end_time,
          description: payload_json.description,
          updated_by: request.approved_by
        });
      } else if (request_type === 'AARTI_DELETE') {
        await AartiModel.softDelete(payload_json.aarti_id, request.approved_by);
      }
      
      console.log(`[WORKFLOW] Successfully applied ${request_type} changes for temple ${temple_id}`);
    } catch (error) {
      console.error(`[WORKFLOW APPLY ERROR] ${error.message}`);
    }
  }
}

module.exports = ApprovalWorkflowService;
