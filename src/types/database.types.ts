export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = 'admin' | 'lab_assistant' | 'faculty' | 'student';

export type BorrowStatus =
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
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string;
          student_or_staff_id: string | null;
          role: UserRole;
          department: string | null;
          phone: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name: string;
          student_or_staff_id?: string | null;
          role?: UserRole;
          department?: string | null;
          phone?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string;
          student_or_staff_id?: string | null;
          role?: UserRole;
          department?: string | null;
          phone?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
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
          created_at?: string;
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
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          description?: string | null;
          parent_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          parent_id?: string | null;
          created_at?: string;
          updated_at?: string;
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
          updated_at: string;
        };
        Insert: {
          id?: string;
          lab_name: string;
          cabinet: string;
          shelf: string;
          bin?: string | null;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          lab_name?: string;
          cabinet?: string;
          shelf?: string;
          bin?: string | null;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      components: {
        Row: {
          id: string;
          sku: string;
          name: string;
          category_id: string | null;
          manufacturer: string | null;
          manufacturer_part_number: string | null;
          package_type: string | null;
          description: string | null;
          unit_of_measurement: string;
          quantity_on_hand: number;
          quantity_reserved: number;
          total_quantity: number;
          available_quantity: number;
          reserved_quantity: number;
          min_threshold: number;
          storage_location: string | null;
          storage_location_id: string | null;
          datasheet_url: string | null;
          image_url: string | null;
          is_active: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          sku: string;
          name: string;
          category_id?: string | null;
          manufacturer?: string | null;
          manufacturer_part_number?: string | null;
          package_type?: string | null;
          description?: string | null;
          unit_of_measurement?: string;
          quantity_on_hand?: number;
          quantity_reserved?: number;
          total_quantity?: number;
          available_quantity?: number;
          reserved_quantity?: number;
          min_threshold?: number;
          storage_location?: string | null;
          storage_location_id?: string | null;
          datasheet_url?: string | null;
          image_url?: string | null;
          is_active?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          sku?: string;
          name?: string;
          category_id?: string | null;
          manufacturer?: string | null;
          manufacturer_part_number?: string | null;
          package_type?: string | null;
          description?: string | null;
          unit_of_measurement?: string;
          quantity_on_hand?: number;
          quantity_reserved?: number;
          total_quantity?: number;
          available_quantity?: number;
          reserved_quantity?: number;
          min_threshold?: number;
          storage_location?: string | null;
          storage_location_id?: string | null;
          datasheet_url?: string | null;
          image_url?: string | null;
          is_active?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      borrow_requests: {
        Row: {
          id: string;
          request_number: string;
          user_id: string;
          student_id: string;
          purpose: string;
          project_name: string | null;
          course_code: string | null;
          required_date: string;
          expected_return_date: string;
          actual_return_date: string | null;
          status: BorrowStatus;
          reviewed_by: string | null;
          approved_by: string | null;
          reviewed_at: string | null;
          approved_at: string | null;
          review_notes: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          request_number?: string;
          user_id?: string;
          student_id?: string;
          purpose: string;
          project_name?: string | null;
          course_code?: string | null;
          required_date?: string;
          expected_return_date?: string;
          actual_return_date?: string | null;
          status?: BorrowStatus;
          reviewed_by?: string | null;
          approved_by?: string | null;
          reviewed_at?: string | null;
          approved_at?: string | null;
          review_notes?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          request_number?: string;
          user_id?: string;
          student_id?: string;
          purpose?: string;
          project_name?: string | null;
          course_code?: string | null;
          required_date?: string;
          expected_return_date?: string;
          actual_return_date?: string | null;
          status?: BorrowStatus;
          reviewed_by?: string | null;
          approved_by?: string | null;
          reviewed_at?: string | null;
          approved_at?: string | null;
          review_notes?: string | null;
          notes?: string | null;
          created_at?: string;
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
          status: BorrowStatus;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          request_id: string;
          component_id: string;
          quantity_requested: number;
          quantity_approved?: number;
          quantity_issued?: number;
          quantity_returned?: number;
          status?: BorrowStatus;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          request_id?: string;
          component_id?: string;
          quantity_requested?: number;
          quantity_approved?: number;
          quantity_issued?: number;
          quantity_returned?: number;
          status?: BorrowStatus;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      inventory_transactions: {
        Row: {
          id: string;
          transaction_number: string;
          component_id: string;
          user_id: string;
          performed_by: string;
          transaction_type: TransactionType;
          quantity_delta: number;
          quantity: number;
          previous_quantity: number;
          new_quantity: number;
          borrow_request_id: string | null;
          reference_request_id: string | null;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          transaction_number?: string;
          component_id: string;
          user_id?: string;
          performed_by?: string;
          transaction_type: TransactionType;
          quantity_delta?: number;
          quantity?: number;
          previous_quantity?: number;
          new_quantity?: number;
          borrow_request_id?: string | null;
          reference_request_id?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          transaction_number?: string;
          component_id?: string;
          user_id?: string;
          performed_by?: string;
          transaction_type?: TransactionType;
          quantity_delta?: number;
          quantity?: number;
          previous_quantity?: number;
          new_quantity?: number;
          borrow_request_id?: string | null;
          reference_request_id?: string | null;
          notes?: string | null;
          created_at?: string;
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
          table_name?: string;
          record_id?: string;
          action?: string;
          old_data?: Json | null;
          new_data?: Json | null;
          performed_by?: string | null;
          ip_address?: string | null;
          created_at?: string;
        };
      };
    };
    Functions: {
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_lab_assistant: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_faculty: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_staff: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      current_user_role: {
        Args: Record<PropertyKey, never>;
        Returns: UserRole;
      };
      record_stock_receipt: {
        Args: {
          p_component_id: string;
          p_quantity: number;
          p_reference?: string | null;
          p_notes?: string | null;
        };
        Returns: Json;
      };
      adjust_stock: {
        Args: {
          p_component_id: string;
          p_adjustment_quantity: number;
          p_reason: string;
          p_notes?: string | null;
          p_transaction_type?: string;
        };
        Returns: Json;
      };
      approve_borrow_request: {
        Args: {
          p_request_id: string;
          p_approver_id: string;
          p_notes?: string | null;
        };
        Returns: Json;
      };
      issue_borrow_request: {
        Args: {
          p_request_id: string;
          p_issuer_id: string;
          p_notes?: string | null;
        };
        Returns: Json;
      };
      return_borrow_request: {
        Args: {
          p_request_id: string;
          p_receiver_id: string;
          p_notes?: string | null;
        };
        Returns: Json;
      };
      reject_borrow_request: {
        Args: {
          p_request_id: string;
          p_rejector_id: string;
          p_reason?: string | null;
        };
        Returns: Json;
      };
      partial_return_borrow_request: {
        Args: {
          p_request_id: string;
          p_item_id: string;
          p_return_qty: number;
          p_receiver_id: string;
          p_notes?: string | null;
        };
        Returns: Json;
      };
    };
  };
}
