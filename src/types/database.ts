export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = 'admin' | 'lab_assistant' | 'faculty' | 'student' | 'member';

export type ComponentStockStatus =
  | 'available'
  | 'low_stock'
  | 'out_of_stock'
  | 'discontinued';

export type BorrowRequestStatus =
  | 'pending'
  | 'approved'
  | 'issued'
  | 'returned'
  | 'partially_returned'
  | 'rejected'
  | 'cancelled';

export type TransactionType =
  | 'stock_in'
  | 'stock_out'
  | 'audit_adjustment'
  | 'borrow_reserved'
  | 'borrow_issued'
  | 'borrow_returned'
  | 'damaged_loss';

export interface Database {
  public: {
    Tables: {
      user_profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string;
          role: UserRole;
          department: string | null;
          student_id: string | null;
          phone: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name: string;
          role?: UserRole;
          department?: string | null;
          student_id?: string | null;
          phone?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string;
          role?: UserRole;
          department?: string | null;
          student_id?: string | null;
          phone?: string | null;
          updated_at?: string;
        };
      };
      categories: {
        Row: {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          parent_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          description?: string | null;
          parent_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          parent_id?: string | null;
        };
      };
      storage_locations: {
        Row: {
          id: string;
          lab_name: string;
          cabinet: string;
          shelf: string;
          bin: string | null;
          description: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          lab_name: string;
          cabinet: string;
          shelf: string;
          bin?: string | null;
          description?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          lab_name?: string;
          cabinet?: string;
          shelf?: string;
          bin?: string | null;
          description?: string | null;
        };
      };
      components: {
        Row: {
          id: string;
          sku: string;
          name: string;
          description: string | null;
          category_id: string | null;
          storage_location_id: string | null;
          total_quantity: number;
          available_quantity: number;
          reserved_quantity: number;
          min_threshold: number;
          datasheet_url: string | null;
          image_url: string | null;
          package_type: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          sku: string;
          name: string;
          description?: string | null;
          category_id?: string | null;
          storage_location_id?: string | null;
          total_quantity?: number;
          available_quantity?: number;
          reserved_quantity?: number;
          min_threshold?: number;
          datasheet_url?: string | null;
          image_url?: string | null;
          package_type?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          sku?: string;
          name?: string;
          description?: string | null;
          category_id?: string | null;
          storage_location_id?: string | null;
          total_quantity?: number;
          available_quantity?: number;
          reserved_quantity?: number;
          min_threshold?: number;
          datasheet_url?: string | null;
          image_url?: string | null;
          package_type?: string | null;
          is_active?: boolean;
          updated_at?: string;
        };
      };
      borrow_requests: {
        Row: {
          id: string;
          request_number: string;
          student_id: string;
          purpose: string;
          project_name: string | null;
          course_code: string | null;
          status: BorrowRequestStatus;
          requested_at: string;
          approved_by: string | null;
          approved_at: string | null;
          expected_return_date: string;
          actual_return_date: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          request_number?: string;
          student_id: string;
          purpose: string;
          project_name?: string | null;
          course_code?: string | null;
          status?: BorrowRequestStatus;
          requested_at?: string;
          approved_by?: string | null;
          approved_at?: string | null;
          expected_return_date: string;
          actual_return_date?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          request_number?: string;
          student_id?: string;
          purpose?: string;
          project_name?: string | null;
          course_code?: string | null;
          status?: BorrowRequestStatus;
          approved_by?: string | null;
          approved_at?: string | null;
          expected_return_date?: string;
          actual_return_date?: string | null;
          notes?: string | null;
          updated_at?: string;
        };
      };
      borrow_request_items: {
        Row: {
          id: string;
          request_id: string;
          component_id: string;
          quantity_requested: number;
          quantity_approved: number;
          quantity_issued: number;
          quantity_returned: number;
          status: BorrowRequestStatus;
          notes: string | null;
        };
        Insert: {
          id?: string;
          request_id: string;
          component_id: string;
          quantity_requested: number;
          quantity_approved?: number;
          quantity_issued?: number;
          quantity_returned?: number;
          status?: BorrowRequestStatus;
          notes?: string | null;
        };
        Update: {
          id?: string;
          request_id?: string;
          component_id?: string;
          quantity_requested?: number;
          quantity_approved?: number;
          quantity_issued?: number;
          quantity_returned?: number;
          status?: BorrowRequestStatus;
          notes?: string | null;
        };
      };
      inventory_transactions: {
        Row: {
          id: string;
          transaction_number: string;
          component_id: string;
          transaction_type: TransactionType;
          quantity: number;
          previous_quantity: number;
          new_quantity: number;
          reference_request_id: string | null;
          performed_by: string;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          transaction_number?: string;
          component_id: string;
          transaction_type: TransactionType;
          quantity: number;
          previous_quantity: number;
          new_quantity: number;
          reference_request_id?: string | null;
          performed_by: string;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          transaction_number?: string;
          notes?: string | null;
        };
      };
      audit_logs: {
        Row: {
          id: string;
          table_name: string;
          record_id: string;
          action: string;
          old_data: Json | null;
          new_data: Json | null;
          performed_by: string | null;
          ip_address: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          table_name: string;
          record_id: string;
          action: string;
          old_data?: Json | null;
          new_data?: Json | null;
          performed_by?: string | null;
          ip_address?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
        };
      };
    };
    Functions: {
      approve_borrow_request: {
        Args: {
          p_request_id: string;
          p_approver_id: string;
          p_notes?: string;
        };
        Returns: boolean;
      };
      issue_borrow_request: {
        Args: {
          p_request_id: string;
          p_issuer_id: string;
          p_notes?: string;
        };
        Returns: boolean;
      };
      return_borrow_request: {
        Args: {
          p_request_id: string;
          p_receiver_id: string;
          p_notes?: string;
        };
        Returns: boolean;
      };
    };
  };
}
